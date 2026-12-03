use std::time::Duration;

use fabbis_backend::{AppState, app, config::Config};
use sqlx::postgres::PgPoolOptions;
use tokio::net::TcpListener;
use tracing_subscriber::EnvFilter;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Saat pengembangan, isi variabel dari `.env` (dicari di folder ini dan folder induknya).
    // Di server, variabel diisi langsung oleh Docker, jadi `.env` boleh tidak ada.
    let _ = dotenvy::dotenv();

    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| EnvFilter::new("fabbis_backend=info,tower_http=info")),
        )
        .init();

    let config = Config::from_env()?;

    let db = PgPoolOptions::new()
        .max_connections(10)
        .acquire_timeout(Duration::from_secs(5))
        .connect(&config.database_url)
        .await?;

    // Menjalankan file di `migrations/` yang belum pernah dijalankan.
    sqlx::migrate!("../migrations").run(&db).await?;
    tracing::info!("migrasi database selesai");

    let listener = TcpListener::bind(config.bind_addr).await?;
    tracing::info!("backend jalan di http://{}", config.bind_addr);

    axum::serve(listener, app(AppState { db }))
        .with_graceful_shutdown(shutdown_signal())
        .await?;

    Ok(())
}

/// Berhenti dengan rapi saat Ctrl+C ditekan.
async fn shutdown_signal() {
    let _ = tokio::signal::ctrl_c().await;
    tracing::info!("backend berhenti");
}
