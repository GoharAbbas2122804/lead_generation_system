// src/models.rs — Data contracts compatible with Next.js GlobalLeadRecord
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LeadRecord {
    pub id: String,
    pub dedup_hash: String,
    pub business_name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub domain: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub website: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub phone: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub email: Option<String>,
    #[serde(default)]
    pub emails: Vec<String>,
    #[serde(default)]
    pub is_email_verified: bool,

    pub niche_slug: String,
    pub parent_industry: String,
    #[serde(default)]
    pub sub_category: String,
    #[serde(default)]
    pub category_display_name: String,

    pub country_code: String,
    pub state_code: String,
    pub city: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub address: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub postal_code: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub latitude: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub longitude: Option<f64>,

    #[serde(skip_serializing_if = "Option::is_none")]
    pub rating: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub review_count: Option<u32>,
    #[serde(default)]
    pub lead_score: u32,
    #[serde(default)]
    pub tech_stack: Vec<String>,

    #[serde(skip_serializing_if = "Option::is_none")]
    pub summary: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub linkedin: Option<String>,
    #[serde(default = "default_source")]
    pub source: String,
    #[serde(default)]
    pub claimed_by_user_ids: Vec<String>,

    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub updated_at: String,
}

fn default_source() -> String {
    "scraper".to_string()
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchQuery {
    pub q: Option<String>,
    pub industry: Option<String>,
    pub niche: Option<String>,
    pub country: Option<String>,
    pub state: Option<String>,
    pub city: Option<String>,
    pub tech: Option<String>, // comma-separated
    #[serde(default)]
    pub min_score: Option<u32>,
    #[serde(default)]
    pub max_score: Option<u32>,
    #[serde(default)]
    pub verified_only: Option<bool>,
    #[serde(default)]
    pub has_website: Option<bool>,
    #[serde(default)]
    pub has_phone: Option<bool>,
    #[serde(default)]
    pub min_rating: Option<f64>,
    #[serde(default)]
    pub min_reviews: Option<u32>,
    pub lat: Option<f64>,
    pub lng: Option<f64>,
    pub radius_miles: Option<f64>,
    pub exclude_claimed_by_user_id: Option<String>,
    pub sort_by: Option<String>,
    pub limit: Option<usize>,
    pub offset: Option<usize>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FacetBucket {
    pub key: String,
    pub label: String,
    pub count: u64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FacetsPayload {
    pub total: u64,
    pub industries: Vec<FacetBucket>,
    pub niches: Vec<FacetBucket>,
    pub countries: Vec<FacetBucket>,
    pub tech_signals: Vec<FacetBucket>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchResponse {
    pub success: bool,
    pub engine: String,
    pub total: usize,
    pub execution_time_ms: f64,
    pub execution_time_us: u128,
    pub leads: Vec<LeadRecord>,
    pub facets: FacetsPayload,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IngestResponse {
    pub success: bool,
    pub inserted: usize,
    pub updated: usize,
    pub total: usize,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HealthResponse {
    pub status: String,
    pub engine: String,
    pub total_leads: usize,
    pub bitmap_count: usize,
    pub estimated_bitmap_bytes: usize,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IngestPayload {
    pub leads: Vec<LeadRecord>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClaimPayload {
    pub user_id: String,
    pub lead_ids: Vec<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ClaimResponse {
    pub success: bool,
    pub claimed: usize,
    pub extra: HashMap<String, usize>,
}
