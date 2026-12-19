// src/engine.rs — SIMD-Accelerated RoaringBitmap Inverted Search Engine
use crate::models::{FacetBucket, FacetsPayload, LeadRecord, SearchQuery, SearchResponse};
use roaring::RoaringBitmap;
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::time::Instant;

pub struct RoaringSearchEngine {
    records: Vec<LeadRecord>,
    id_to_slot: HashMap<String, u32>,
    dedup_to_slot: HashMap<String, u32>,

    // Compressed RoaringBitmap Indexes (10M IDs = ~2MB RAM)
    all_bitmap: RoaringBitmap,
    niche_bitmaps: HashMap<String, RoaringBitmap>,
    industry_bitmaps: HashMap<String, RoaringBitmap>,
    country_bitmaps: HashMap<String, RoaringBitmap>,
    geo_bitmaps: HashMap<String, RoaringBitmap>, // "US:CA"
    city_bitmaps: HashMap<String, RoaringBitmap>,
    tech_bitmaps: HashMap<String, RoaringBitmap>,
    verified_bitmap: RoaringBitmap,
    claimed_bitmaps: HashMap<String, RoaringBitmap>, // userId -> RoaringBitmap

    snapshot_path: Option<PathBuf>,
}

impl RoaringSearchEngine {
    pub fn new(snapshot_path: Option<PathBuf>) -> Self {
        let mut engine = Self {
            records: Vec::new(),
            id_to_slot: HashMap::new(),
            dedup_to_slot: HashMap::new(),
            all_bitmap: RoaringBitmap::new(),
            niche_bitmaps: HashMap::new(),
            industry_bitmaps: HashMap::new(),
            country_bitmaps: HashMap::new(),
            geo_bitmaps: HashMap::new(),
            city_bitmaps: HashMap::new(),
            tech_bitmaps: HashMap::new(),
            verified_bitmap: RoaringBitmap::new(),
            claimed_bitmaps: HashMap::new(),
            snapshot_path,
        };
        engine.load_snapshot();
        engine
    }

    fn load_snapshot(&mut self) {
        if let Some(path) = self.snapshot_path.clone() {
            if path.exists() {
                if let Ok(raw) = fs::read_to_string(&path) {
                    if let Ok(leads) = serde_json::from_str::<Vec<LeadRecord>>(&raw) {
                        self.upsert_batch_internal(leads, false);
                        println!("📦 [ghost-search] Loaded {} leads from snapshot {:?}", self.records.len(), path);
                    }
                }
            }
        }
    }

    fn save_snapshot(&self) {
        if let Some(ref path) = self.snapshot_path {
            if let Some(parent) = path.parent() {
                if !parent.as_os_str().is_empty() {
                    let _ = fs::create_dir_all(parent);
                }
            }
            if let Ok(json) = serde_json::to_string(&self.records) {
                let tmp_path = path.with_extension("tmp");
                if fs::write(&tmp_path, json).is_ok() {
                    if let Err(e) = fs::rename(&tmp_path, path) {
                        eprintln!("⚠️ [ghost-search] Atomic snapshot rename failed: {}", e);
                        let _ = fs::remove_file(&tmp_path);
                    }
                }
            }
        }
    }

    fn insert_bitmap(map: &mut HashMap<String, RoaringBitmap>, key: &str, slot: u32) {
        if key.is_empty() {
            return;
        }
        map.entry(key.to_lowercase())
            .or_insert_with(RoaringBitmap::new)
            .insert(slot);
    }

    fn index_record(&mut self, slot: u32) {
        let rec = &self.records[slot as usize];
        self.all_bitmap.insert(slot);

        Self::insert_bitmap(&mut self.niche_bitmaps, &rec.niche_slug, slot);
        Self::insert_bitmap(&mut self.industry_bitmaps, &rec.parent_industry, slot);
        Self::insert_bitmap(&mut self.country_bitmaps, &rec.country_code, slot);

        let geo_key = format!("{}:{}", rec.country_code, rec.state_code);
        Self::insert_bitmap(&mut self.geo_bitmaps, &geo_key, slot);
        Self::insert_bitmap(&mut self.city_bitmaps, &rec.city, slot);

        for tech in &rec.tech_stack {
            Self::insert_bitmap(&mut self.tech_bitmaps, tech, slot);
        }

        if rec.is_email_verified {
            self.verified_bitmap.insert(slot);
        } else {
            self.verified_bitmap.remove(slot);
        }

        for uid in &rec.claimed_by_user_ids {
            Self::insert_bitmap(&mut self.claimed_bitmaps, uid, slot);
        }
    }

    pub fn upsert_batch(&mut self, inputs: Vec<LeadRecord>) -> (usize, usize, usize) {
        self.upsert_batch_internal(inputs, true)
    }

    fn upsert_batch_internal(&mut self, inputs: Vec<LeadRecord>, persist: bool) -> (usize, usize, usize) {
        let mut inserted = 0;
        let mut updated = 0;

        for item in inputs {
            if let Some(&existing_slot) = self.dedup_to_slot.get(&item.dedup_hash) {
                let existing = &mut self.records[existing_slot as usize];
                for em in &item.emails {
                    if !existing.emails.contains(em) {
                        existing.emails.push(em.clone());
                    }
                }
                if existing.email.is_none() && item.email.is_some() {
                    existing.email = item.email.clone();
                }
                for tech in &item.tech_stack {
                    if !existing.tech_stack.contains(tech) {
                        existing.tech_stack.push(tech.clone());
                    }
                }
                if item.is_email_verified {
                    existing.is_email_verified = true;
                }
                if item.lead_score > existing.lead_score {
                    existing.lead_score = item.lead_score;
                }
                if existing.latitude.is_none() && item.latitude.is_some() {
                    existing.latitude = item.latitude;
                    existing.longitude = item.longitude;
                }
                existing.updated_at = item.updated_at;
                self.index_record(existing_slot);
                updated += 1;
            } else {
                let slot = self.records.len() as u32;
                self.id_to_slot.insert(item.id.clone(), slot);
                self.dedup_to_slot.insert(item.dedup_hash.clone(), slot);
                self.records.push(item);
                self.index_record(slot);
                inserted += 1;
            }
        }

        if persist && (inserted > 0 || updated > 0) {
            self.save_snapshot();
        }

        (inserted, updated, self.records.len())
    }

    pub fn mark_claimed(&mut self, user_id: &str, lead_ids: &[String]) -> usize {
        let mut count = 0;
        for lid in lead_ids {
            if let Some(&slot) = self.id_to_slot.get(lid) {
                let rec = &mut self.records[slot as usize];
                if !rec.claimed_by_user_ids.contains(&user_id.to_string()) {
                    rec.claimed_by_user_ids.push(user_id.to_string());
                    Self::insert_bitmap(&mut self.claimed_bitmaps, user_id, slot);
                    count += 1;
                }
            }
        }
        if count > 0 {
            self.save_snapshot();
        }
        count
    }

    pub fn search(&self, q: &SearchQuery) -> SearchResponse {
        let start = Instant::now();
        let mut candidates = self.all_bitmap.clone();

        // 1. O(1) RoaringBitmap Intersections
        if let Some(ref industry) = q.industry {
            if industry != "all" {
                match self.industry_bitmaps.get(&industry.to_lowercase()) {
                    Some(bm) => candidates &= bm,
                    None => candidates.clear(),
                }
            }
        }

        if let Some(ref niche) = q.niche {
            if niche != "all" {
                let n_lower = niche.to_lowercase();
                if let Some(exact) = self.niche_bitmaps.get(&n_lower) {
                    candidates &= exact;
                } else {
                    // Prefix match across niche slugs (e.g. "healthcare.dental")
                    let mut union_bm = RoaringBitmap::new();
                    for (slug, bm) in &self.niche_bitmaps {
                        if slug.starts_with(&n_lower) || slug.contains(&n_lower) {
                            union_bm |= bm;
                        }
                    }
                    candidates &= union_bm;
                }
            }
        }

        if let Some(ref country) = q.country {
            if country != "all" {
                if let Some(ref state) = q.state {
                    if state != "all" {
                        let geo_key = format!("{}:{}", country, state).to_lowercase();
                        match self.geo_bitmaps.get(&geo_key) {
                            Some(bm) => candidates &= bm,
                            None => candidates.clear(),
                        }
                    } else {
                        match self.country_bitmaps.get(&country.to_lowercase()) {
                            Some(bm) => candidates &= bm,
                            None => candidates.clear(),
                        }
                    }
                } else {
                    match self.country_bitmaps.get(&country.to_lowercase()) {
                        Some(bm) => candidates &= bm,
                        None => candidates.clear(),
                    }
                }
            }
        }

        if let Some(ref city) = q.city {
            if !city.is_empty() && city != "all" {
                match self.city_bitmaps.get(&city.to_lowercase()) {
                    Some(bm) => candidates &= bm,
                    None => candidates.clear(),
                }
            }
        }

        if let Some(ref tech_str) = q.tech {
            for t in tech_str.split(',').map(|s| s.trim()).filter(|s| !s.is_empty()) {
                match self.tech_bitmaps.get(&t.to_lowercase()) {
                    Some(bm) => candidates &= bm,
                    None => candidates.clear(),
                }
            }
        }

        if q.verified_only.unwrap_or(false) {
            candidates &= &self.verified_bitmap;
        }

        if let Some(ref uid) = q.exclude_claimed_by_user_id {
            if let Some(claimed_bm) = self.claimed_bitmaps.get(&uid.to_lowercase()) {
                candidates -= claimed_bm;
            }
        }

        // 2. Scalar & Geospatial Radius Filtering
        let min_score = q.min_score.unwrap_or(0);
        let max_score = q.max_score;
        let has_website = q.has_website.unwrap_or(false);
        let has_phone = q.has_phone.unwrap_or(false);
        let min_rating = q.min_rating;
        let min_reviews = q.min_reviews;
        let text_q = q.q.as_ref().map(|s| s.trim().to_lowercase()).filter(|s| !s.is_empty());
        let has_radius = q.lat.is_some() && q.lng.is_some() && q.radius_miles.is_some();

        let mut matched: Vec<&LeadRecord> = candidates
            .iter()
            .filter_map(|slot| {
                let rec = &self.records[slot as usize];
                if rec.lead_score < min_score {
                    return None;
                }
                if let Some(max_s) = max_score {
                    if rec.lead_score > max_s {
                        return None;
                    }
                }
                if has_website
                    && rec.website.as_deref().map(|s| s.trim().is_empty()).unwrap_or(true)
                {
                    return None;
                }
                if has_phone
                    && rec.phone.as_deref().map(|s| s.trim().is_empty()).unwrap_or(true)
                {
                    return None;
                }
                if let Some(min_r) = min_rating {
                    if rec.rating.unwrap_or(0.0) < min_r {
                        return None;
                    }
                }
                if let Some(min_rev) = min_reviews {
                    if rec.review_count.unwrap_or(0) < min_rev {
                        return None;
                    }
                }
                if let Some(ref tq) = text_q {
                    let hay = format!(
                        "{} {} {} {} {}",
                        rec.business_name,
                        rec.city,
                        rec.category_display_name,
                        rec.domain.as_deref().unwrap_or(""),
                        rec.summary.as_deref().unwrap_or("")
                    )
                    .to_lowercase();
                    if !hay.contains(tq) {
                        return None;
                    }
                }
                if has_radius {
                    let (qlat, qlng, max_miles) = (q.lat.unwrap(), q.lng.unwrap(), q.radius_miles.unwrap());
                    match (rec.latitude, rec.longitude) {
                        (Some(rlat), Some(rlng)) => {
                            if haversine_miles(qlat, qlng, rlat, rlng) > max_miles {
                                return None;
                            }
                        }
                        _ => return None,
                    }
                }
                Some(rec)
            })
            .collect();

        // 3. Sort
        match q.sort_by.as_deref() {
            Some("rating_desc") => {
                matched.sort_by(|a, b| {
                    b.rating
                        .unwrap_or(0.0)
                        .partial_cmp(&a.rating.unwrap_or(0.0))
                        .unwrap_or(std::cmp::Ordering::Equal)
                });
            }
            Some("reviews_desc") => {
                matched.sort_by(|a, b| {
                    b.review_count
                        .unwrap_or(0)
                        .cmp(&a.review_count.unwrap_or(0))
                });
            }
            Some("newest") => {
                matched.sort_by(|a, b| b.created_at.cmp(&a.created_at));
            }
            _ => {
                matched.sort_by(|a, b| b.lead_score.cmp(&a.lead_score));
            }
        }

        let total = matched.len();
        let offset = q.offset.unwrap_or(0);
        let limit = q.limit.unwrap_or(50).min(200);

        let paginated: Vec<LeadRecord> = matched
            .into_iter()
            .skip(offset)
            .take(limit)
            .cloned()
            .collect();

        let elapsed = start.elapsed();
        let facets = self.get_facets();

        SearchResponse {
            success: true,
            engine: "ghost-search-rust-roaring".to_string(),
            total,
            execution_time_ms: (elapsed.as_secs_f64() * 1000.0 * 100.0).round() / 100.0,
            execution_time_us: elapsed.as_micros(),
            leads: paginated,
            facets,
        }
    }

    pub fn get_facets(&self) -> FacetsPayload {
        let mut industries: Vec<FacetBucket> = self
            .industry_bitmaps
            .iter()
            .map(|(k, bm)| FacetBucket {
                key: k.clone(),
                label: k.clone(),
                count: bm.len(),
            })
            .collect();
        industries.sort_by(|a, b| b.count.cmp(&a.count));

        let mut niches: Vec<FacetBucket> = self
            .niche_bitmaps
            .iter()
            .map(|(k, bm)| FacetBucket {
                key: k.clone(),
                label: k.clone(),
                count: bm.len(),
            })
            .collect();
        niches.sort_by(|a, b| b.count.cmp(&a.count));

        let mut countries: Vec<FacetBucket> = self
            .country_bitmaps
            .iter()
            .map(|(k, bm)| FacetBucket {
                key: k.to_uppercase(),
                label: k.to_uppercase(),
                count: bm.len(),
            })
            .collect();
        countries.sort_by(|a, b| b.count.cmp(&a.count));

        let mut tech_signals: Vec<FacetBucket> = self
            .tech_bitmaps
            .iter()
            .map(|(k, bm)| FacetBucket {
                key: k.clone(),
                label: k.clone(),
                count: bm.len(),
            })
            .collect();
        tech_signals.sort_by(|a, b| b.count.cmp(&a.count));

        FacetsPayload {
            total: self.records.len() as u64,
            industries,
            niches,
            countries,
            tech_signals,
        }
    }

    pub fn stats(&self) -> (usize, usize, usize) {
        let mut total_bytes = self.all_bitmap.serialized_size();
        let mut bitmap_count = 1;

        for bm in self.niche_bitmaps.values()
            .chain(self.industry_bitmaps.values())
            .chain(self.geo_bitmaps.values())
            .chain(self.tech_bitmaps.values())
        {
            total_bytes += bm.serialized_size();
            bitmap_count += 1;
        }

        (self.records.len(), bitmap_count, total_bytes)
    }
}

/// Haversine great-circle distance in miles
pub fn haversine_miles(lat1: f64, lon1: f64, lat2: f64, lon2: f64) -> f64 {
    const EARTH_RADIUS_MILES: f64 = 3958.8;
    let d_lat = (lat2 - lat1).to_radians();
    let d_lon = (lon2 - lon1).to_radians();
    let a = (d_lat / 2.0).sin().powi(2)
        + lat1.to_radians().cos() * lat2.to_radians().cos() * (d_lon / 2.0).sin().powi(2);
    let c = 2.0 * a.sqrt().asin();
    EARTH_RADIUS_MILES * c
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mock_lead(
        id: &str,
        name: &str,
        niche: &str,
        state: &str,
        lat: f64,
        lng: f64,
        score: u32,
        tech: Vec<&str>,
    ) -> LeadRecord {
        LeadRecord {
            id: id.to_string(),
            dedup_hash: format!("hash-{}", id),
            business_name: name.to_string(),
            domain: Some(format!("{}.com", id)),
            website: Some(format!("https://{}.com", id)),
            phone: None,
            email: Some(format!("hi@{}.com", id)),
            emails: vec![format!("hi@{}.com", id)],
            is_email_verified: true,
            niche_slug: niche.to_string(),
            parent_industry: "Healthcare".to_string(),
            sub_category: "Dental".to_string(),
            category_display_name: "Dentist".to_string(),
            country_code: "US".to_string(),
            state_code: state.to_string(),
            city: "Los Angeles".to_string(),
            address: None,
            postal_code: None,
            latitude: Some(lat),
            longitude: Some(lng),
            rating: Some(4.8),
            review_count: Some(50),
            lead_score: score,
            tech_stack: tech.into_iter().map(|s| s.to_string()).collect(),
            summary: None,
            linkedin: None,
            source: "test".to_string(),
            claimed_by_user_ids: vec![],
            created_at: "2026-11-25T00:00:00Z".to_string(),
            updated_at: "2026-11-25T00:00:00Z".to_string(),
        }
    }

    #[test]
    fn test_roaring_bitmap_intersection_and_radius() {
        let mut engine = RoaringSearchEngine::new(None);
        engine.upsert_batch(vec![
            mock_lead("1", "LA Smile Dental", "healthcare.dental.dentist", "CA", 34.0522, -118.2437, 92, vec!["meta_pixel"]),
            mock_lead("2", "Santa Monica Dental", "healthcare.dental.dentist", "CA", 34.0195, -118.4912, 85, vec!["wordpress"]),
            mock_lead("3", "Miami Smile", "healthcare.dental.dentist", "FL", 25.7617, -80.1918, 95, vec!["meta_pixel"]),
        ]);

        // 1. Multi-faceted RoaringBitmap intersection: CA + meta_pixel
        let res = engine.search(&SearchQuery {
            q: None,
            industry: None,
            niche: Some("healthcare.dental.dentist".to_string()),
            country: Some("US".to_string()),
            state: Some("CA".to_string()),
            city: None,
            tech: Some("meta_pixel".to_string()),
            min_score: None,
            max_score: None,
            verified_only: Some(true),
            has_website: None,
            has_phone: None,
            min_rating: None,
            min_reviews: None,
            lat: None,
            lng: None,
            radius_miles: None,
            exclude_claimed_by_user_id: None,
            sort_by: None,
            limit: None,
            offset: None,
        });
        assert_eq!(res.total, 1);
        assert_eq!(res.leads[0].id, "1");

        // 2. Geospatial radius: 20 miles around Downtown LA excludes Miami, includes both LA & Santa Monica (~14 miles)
        let geo_res = engine.search(&SearchQuery {
            q: None,
            industry: None,
            niche: None,
            country: None,
            state: None,
            city: None,
            tech: None,
            min_score: None,
            max_score: None,
            verified_only: None,
            has_website: None,
            has_phone: None,
            min_rating: None,
            min_reviews: None,
            lat: Some(34.0522),
            lng: Some(-118.2437),
            radius_miles: Some(20.0),
            exclude_claimed_by_user_id: None,
            sort_by: None,
            limit: None,
            offset: None,
        });
        assert_eq!(geo_res.total, 2);
    }

    #[test]
    fn test_extended_filters_and_reviews_sort() {
        let mut lead1 = mock_lead("1", "Alpha", "healthcare.dental", "CA", 34.0, -118.0, 90, vec![]);
        lead1.phone = Some("555-0100".to_string());
        lead1.rating = Some(4.9);
        lead1.review_count = Some(20);

        let mut lead2 = mock_lead("2", "Beta", "healthcare.dental", "CA", 34.0, -118.0, 75, vec![]);
        lead2.website = None;
        lead2.phone = Some("555-0200".to_string());
        lead2.rating = Some(4.2);
        lead2.review_count = Some(150);

        let mut lead3 = mock_lead("3", "Gamma", "healthcare.dental", "CA", 34.0, -118.0, 60, vec![]);
        lead3.phone = None;
        lead3.rating = Some(4.6);
        lead3.review_count = Some(80);

        let mut engine = RoaringSearchEngine::new(None);
        engine.upsert_batch(vec![lead1, lead2, lead3]);

        let base_query = || SearchQuery {
            q: None,
            industry: None,
            niche: None,
            country: None,
            state: None,
            city: None,
            tech: None,
            min_score: None,
            max_score: None,
            verified_only: None,
            has_website: None,
            has_phone: None,
            min_rating: None,
            min_reviews: None,
            lat: None,
            lng: None,
            radius_miles: None,
            exclude_claimed_by_user_id: None,
            sort_by: None,
            limit: None,
            offset: None,
        };

        let mut q_max = base_query();
        q_max.max_score = Some(80);
        assert_eq!(engine.search(&q_max).total, 2);

        let mut q_web = base_query();
        q_web.has_website = Some(true);
        assert_eq!(engine.search(&q_web).total, 2);

        let mut q_phone = base_query();
        q_phone.has_phone = Some(true);
        assert_eq!(engine.search(&q_phone).total, 2);

        let mut q_rating = base_query();
        q_rating.min_rating = Some(4.5);
        assert_eq!(engine.search(&q_rating).total, 2);

        let mut q_reviews = base_query();
        q_reviews.min_reviews = Some(50);
        q_reviews.sort_by = Some("reviews_desc".to_string());
        let rev_res = engine.search(&q_reviews);
        assert_eq!(rev_res.total, 2);
        assert_eq!(rev_res.leads[0].id, "2");
        assert_eq!(rev_res.leads[1].id, "3");
    }

    #[test]
    fn test_atomic_snapshot_write_and_reload() {
        let dir = std::env::temp_dir().join(format!("ghost-search-test-{}", std::process::id()));
        let snapshot = dir.join("snapshot.json");
        let tmp = snapshot.with_extension("tmp");

        {
            let mut engine = RoaringSearchEngine::new(Some(snapshot.clone()));
            engine.upsert_batch(vec![mock_lead(
                "snap-1",
                "Snapshot Dental",
                "healthcare.dental",
                "CA",
                34.0,
                -118.0,
                88,
                vec!["wordpress"],
            )]);
        }

        assert!(snapshot.exists());
        assert!(!tmp.exists());

        let reloaded = RoaringSearchEngine::new(Some(snapshot));
        assert_eq!(reloaded.stats().0, 1);

        let _ = fs::remove_dir_all(&dir);
    }
}
