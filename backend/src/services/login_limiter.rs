//! Batas percobaan login: setelah `max` kali gagal untuk satu email dalam `window`,
//! login untuk email itu ditolak sampai percobaan lama kedaluwarsa.
//! Disimpan di memori backend, jadi hilang bila backend restart.

use std::{
    collections::HashMap,
    sync::Mutex,
    time::{Duration, Instant},
};

/// Batas jumlah email yang dicatat, supaya memori tidak membengkak oleh email asal-asalan.
const MAX_KEYS: usize = 10_000;

pub struct LoginLimiter {
    failures: Mutex<HashMap<String, Vec<Instant>>>,
    max: usize,
    window: Duration,
}

impl LoginLimiter {
    pub fn new(max: usize, window: Duration) -> Self {
        Self {
            failures: Mutex::new(HashMap::new()),
            max,
            window,
        }
    }

    pub fn is_blocked(&self, key: &str) -> bool {
        let mut map = self.failures.lock().expect("kunci limiter");
        match map.get_mut(key) {
            Some(times) => {
                self.prune(times);
                times.len() >= self.max
            }
            None => false,
        }
    }

    pub fn record_failure(&self, key: &str) {
        let mut map = self.failures.lock().expect("kunci limiter");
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

    pub fn reset(&self, key: &str) {
        self.failures.lock().expect("kunci limiter").remove(key);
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
        let l = LoginLimiter::new(3, Duration::from_secs(60));
        for _ in 0..2 {
            l.record_failure("a@contoh.id");
        }
        assert!(!l.is_blocked("a@contoh.id"));
        l.record_failure("a@contoh.id");
        assert!(l.is_blocked("a@contoh.id"));
        assert!(!l.is_blocked("b@contoh.id"));
        l.reset("a@contoh.id");
        assert!(!l.is_blocked("a@contoh.id"));
    }

    #[test]
    fn percobaan_lama_kedaluwarsa() {
        let l = LoginLimiter::new(1, Duration::from_millis(20));
        l.record_failure("a@contoh.id");
        assert!(l.is_blocked("a@contoh.id"));
        std::thread::sleep(Duration::from_millis(30));
        assert!(!l.is_blocked("a@contoh.id"));
    }
}
