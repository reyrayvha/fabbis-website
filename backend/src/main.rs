mod cli;

use std::{net::SocketAddr, time::Duration};

use fabbis_backend::{AppState, app, config::Config};
use sqlx::{PgPool, postgres::PgPoolOptions};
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
    let args: Vec<String> = std::env::args().skip(1).collect();

    match args.first().map(String::as_str) {
        None => serve(config).await,
        Some("buat-super-admin") => {
            let db = connect(&config).await?;
            cli::create_super_admin(&db, &args[1..]).await
        }
        Some(other) => Err(format!(
            "perintah tidak dikenal: {other}. Pilihan: (kosong) untuk menyalakan server, atau buat-super-admin"
        )
        .into()),
    }
}

/// Sambung ke database lalu jalankan file di `migrations/` yang belum pernah dijalankan.
async fn connect(config: &Config) -> Result<PgPool, Box<dyn std::error::Error>> {
    let db = PgPoolOptions::new()
        .max_connections(10)
        .acquire_timeout(Duration::from_secs(5))
        .connect(&config.database_url)
        .await?;
    sqlx::migrate!("../migrations").run(&db).await?;
    tracing::info!("migrasi database selesai");
    Ok(db)
}

async fn serve(config: Config) -> Result<(), Box<dyn std::error::Error>> {
    let db = connect(&config).await?;
    let listener = TcpListener::bind(config.bind_addr).await?;
    tracing::info!("backend jalan di http://{}", config.bind_addr);

    // `ConnectInfo` membawa alamat IP pengunjung, dipakai pembatas laju formulir publik.
    let service =
        app(AppState::new(db, config)).into_make_service_with_connect_info::<SocketAddr>();
    axum::serve(listener, service)
        .with_graceful_shutdown(shutdown_signal())
        .await?;
    Ok(())
}

/// Berhenti dengan rapi saat Ctrl+C ditekan, atau saat Docker menghentikan container (SIGTERM).
async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };
    #[cfg(unix)]
    let terminate = async {
        match tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()) {
            Ok(mut sig) => {
                sig.recv().await;
            }
            Err(_) => std::future::pending::<()>().await,
        }
    };
    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();
    tokio::select! {
        () = ctrl_c => {},
        () = terminate => {},
    }
    tracing::info!("backend berhenti");
}
