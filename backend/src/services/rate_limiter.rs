//! Pembatas laju: setelah `max` kejadian untuk satu kunci (email atau alamat IP) dalam `window`,
//! permintaan dengan kunci itu ditolak sampai kejadian lama kedaluwarsa.
//! Disimpan di memori backend, jadi hilang bila backend restart.

use std::{
    collections::HashMap,
    sync::Mutex,
    time::{Duration, Instant},
};

/// Batas jumlah kunci yang dicatat, supaya memori tidak membengkak oleh kunci asal-asalan.
const MAX_KEYS: usize = 10_000;

pub struct RateLimiter {
    hits: Mutex<HashMap<String, Vec<Instant>>>,
    max: usize,
    window: Duration,
}

impl RateLimiter {
    pub fn new(max: usize, window: Duration) -> Self {
        Self {
            hits: Mutex::new(HashMap::new()),
            max,
            window,
        }
    }

    pub fn is_blocked(&self, key: &str) -> bool {
        let mut map = self.hits.lock().expect("kunci limiter");
        match map.get_mut(key) {
            Some(times) => {
                self.prune(times);
                times.len() >= self.max
            }
            None => false,
        }
    }

    pub fn record(&self, key: &str) {
        let mut map = self.hits.lock().expect("kunci limiter");
        if map.len() >= MAX_KEYS {
            map.retain(|_, times| {
                times.retain(|t| t.elapsed() < self.window);
                !times.is_empty()
            });
        }
        let times = map.entry(key.to_owned()).or_default();
        self.prune(times);
        times.push(Instant::now());
    }

    /// Catat satu kejadian dan jawab apakah kunci ini sudah melewati batas.
    pub fn hit(&self, key: &str) -> bool {
        if self.is_blocked(key) {
            return true;
        }
        self.record(key);
        false
    }

    pub fn reset(&self, key: &str) {
        self.hits.lock().expect("kunci limiter").remove(key);
    }

    fn prune(&self, times: &mut Vec<Instant>) {
        times.retain(|t| t.elapsed() < self.window);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn diblokir_setelah_batas_dan_dibuka_saat_reset() {
        let l = RateLimiter::new(3, Duration::from_secs(60));
        for _ in 0..2 {
            l.record("a@contoh.id");
        }
        assert!(!l.is_blocked("a@contoh.id"));
        l.record("a@contoh.id");
        assert!(l.is_blocked("a@contoh.id"));
        assert!(!l.is_blocked("b@contoh.id"));
        l.reset("a@contoh.id");
        assert!(!l.is_blocked("a@contoh.id"));
    }

    #[test]
    fn percobaan_lama_kedaluwarsa() {
        let l = RateLimiter::new(1, Duration::from_millis(20));
        l.record("a@contoh.id");
        assert!(l.is_blocked("a@contoh.id"));
        std::thread::sleep(Duration::from_millis(30));
        assert!(!l.is_blocked("a@contoh.id"));
    }

    #[test]
    fn hit_menolak_setelah_batas() {
        let l = RateLimiter::new(2, Duration::from_secs(60));
        assert!(!l.hit("10.0.0.1"));
        assert!(!l.hit("10.0.0.1"));
        assert!(l.hit("10.0.0.1"));
        assert!(!l.hit("10.0.0.2"));
    }
}
