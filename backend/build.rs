// Kompilasi ulang bila isi folder migrasi berubah, karena `sqlx::migrate!` menanam file SQL ke program.
fn main() {
    println!("cargo:rerun-if-changed=../migrations");
}
