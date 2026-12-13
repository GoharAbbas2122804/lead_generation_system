// src/main.rs — Ghost-Search RoaringBitmap Microservice (Port 5050)
mod engine;
mod models;

use axum::{
    extract::{Query, State},
    routing::{get, post},
    Json, Router,
};
use engine::RoaringSearchEngine;
use models::{
    ClaimPayload, ClaimResponse, FacetsPayload, HealthResponse, IngestPayload, IngestResponse,
    SearchQuery, SearchResponse,
};
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, RwLock};
use tokio::signal;

type SharedEngine = Arc<RwLock<RoaringSearchEngine>>;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let port = std::env::var("GHOST_SEARCH_PORT").unwrap_or_else(|_| "5050".to_string());
    let snapshot_file = std::env::var("GHOST_SEARCH_SNAPSHOT")
        .unwrap_or_else(|_| "./data/ghost-search-snapshot.json".to_string());

    let engine = Arc::new(RwLock::new(RoaringSearchEngine::new(Some(PathBuf::from(
        snapshot_file,
    )))));

    let app = Router::new()
        .route("/health", get(health_handler))
        .route("/search", get(search_handler))
        .route("/facets", get(facets_handler))
        .route("/ingest", post(ingest_handler))
        .route("/claim", post(claim_handler))
        .with_state(engine);

    let addr = format!("0.0.0.0:{}", port);
    println!("⚡ [ghost-search] RoaringBitmap B2B Search Daemon listening on http://{}", addr);

    let listener = tokio::net::TcpListener::bind(&addr).await?;
    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await?;

    println!("✅ [ghost-search] Cleanly shut down.");
    Ok(())
}

async fn health_handler(State(engine): State<SharedEngine>) -> Json<HealthResponse> {
    let guard = engine.read().unwrap();
    let (total_leads, bitmap_count, estimated_bitmap_bytes) = guard.stats();

    Json(HealthResponse {
        status: "ok".to_string(),
        engine: "ghost-search-rust-roaring".to_string(),
        total_leads,
        bitmap_count,
        estimated_bitmap_bytes,
    })
}

async fn search_handler(
    State(engine): State<SharedEngine>,
    Query(params): Query<SearchQuery>,
) -> Json<SearchResponse> {
    let guard = engine.read().unwrap();
    Json(guard.search(&params))
}

async fn facets_handler(State(engine): State<SharedEngine>) -> Json<FacetsPayload> {
    let guard = engine.read().unwrap();
    Json(guard.get_facets())
}

async fn ingest_handler(
    State(engine): State<SharedEngine>,
    Json(payload): Json<IngestPayload>,
) -> Json<IngestResponse> {
    let mut guard = engine.write().unwrap();
    let (inserted, updated, total) = guard.upsert_batch(payload.leads);

    Json(IngestResponse {
        success: true,
        inserted,
        updated,
        total,
    })
}

async fn claim_handler(
    State(engine): State<SharedEngine>,
    Json(payload): Json<ClaimPayload>,
) -> Json<ClaimResponse> {
    let mut guard = engine.write().unwrap();
    let claimed = guard.mark_claimed(&payload.user_id, &payload.lead_ids);

    Json(ClaimResponse {
        success: true,
        claimed,
        extra: HashMap::new(),
    })
}

async fn shutdown_signal() {
    let _ = signal::ctrl_c().await;
    println!("\n🛑 [ghost-search] Shutdown signal received...");
}
