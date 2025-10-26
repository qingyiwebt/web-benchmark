use axum::{
    routing::get,
    Router,
};
use tokio::net::TcpListener;

async fn handler() -> &'static str {
    "Hello, World"
}

#[tokio::main]
async fn main() {
    let app = Router::new()
        .route("/", get(handler));

    let listener = TcpListener::bind("127.0.0.1:32000")
        .await
        .unwrap();

    axum::serve(listener, app)
        .await
        .unwrap();
}