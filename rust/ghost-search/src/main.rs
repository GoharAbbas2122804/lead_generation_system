// src/main.rs — Ghost-Search RoaringBitmap Microservice (Port 5050)
mod engine;
mod models;

use axum::{
    extract::{Query, State},
    http::StatusCode,
    response::IntoResponse,
    routing::{get, post},
    Json, Router,
};
use engine::RoaringSearchEngine;
use models::{
    ClaimPayload, ClaimResponse, HealthResponse, IngestPayload, IngestResponse, SearchQuery,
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

fn lock_poisoned_response() -> axum::response::Response {
    (
        StatusCode::INTERNAL_SERVER_ERROR,
        Json(serde_json::json!({
            "success": false,
            "error": "Search engine lock poisoned"
        })),
    )
        .into_response()
}

async fn health_handler(State(engine): State<SharedEngine>) -> axum::response::Response {
    let guard = match engine.read() {
        Ok(g) => g,
        Err(_) => return lock_poisoned_response(),
    };
    let (total_leads, bitmap_count, estimated_bitmap_bytes) = guard.stats();

    Json(HealthResponse {
        status: "ok".to_string(),
        engine: "ghost-search-rust-roaring".to_string(),
        total_leads,
        bitmap_count,
        estimated_bitmap_bytes,
    })
    .into_response()
}

async fn search_handler(
    State(engine): State<SharedEngine>,
    Query(params): Query<SearchQuery>,
) -> axum::response::Response {
    let guard = match engine.read() {
        Ok(g) => g,
        Err(_) => return lock_poisoned_response(),
    };
    Json(guard.search(&params)).into_response()
}

async fn facets_handler(State(engine): State<SharedEngine>) -> axum::response::Response {
    let guard = match engine.read() {
        Ok(g) => g,
        Err(_) => return lock_poisoned_response(),
    };
    Json(guard.get_facets()).into_response()
}

async fn ingest_handler(
    State(engine): State<SharedEngine>,
    Json(payload): Json<IngestPayload>,
) -> axum::response::Response {
    let mut guard = match engine.write() {
        Ok(g) => g,
        Err(_) => return lock_poisoned_response(),
    };
    let (inserted, updated, total) = guard.upsert_batch(payload.leads);

    Json(IngestResponse {
        success: true,
        inserted,
        updated,
        total,
    })
    .into_response()
}

async fn claim_handler(
    State(engine): State<SharedEngine>,
    Json(payload): Json<ClaimPayload>,
) -> axum::response::Response {
    let mut guard = match engine.write() {
        Ok(g) => g,
        Err(_) => return lock_poisoned_response(),
    };
    let claimed = guard.mark_claimed(&payload.user_id, &payload.lead_ids);

    Json(ClaimResponse {
        success: true,
        claimed,
        extra: HashMap::new(),
    })
    .into_response()
}

async fn shutdown_signal() {
    #[cfg(unix)]
    {
        if let Ok(mut sigterm) = signal::unix::signal(signal::unix::SignalKind::terminate()) {
            tokio::select! {
                _ = signal::ctrl_c() => {}
                _ = sigterm.recv() => {}
            }
            println!("\n🛑 [ghost-search] Shutdown signal received...");
            return;
        }
    }
    let _ = signal::ctrl_c().await;
    println!("\n🛑 [ghost-search] Shutdown signal received...");
}
