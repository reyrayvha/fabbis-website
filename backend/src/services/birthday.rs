//! Ulang tahun anggota: hanya tanggal dan bulan (docs/API.md, "Ulang tahun").

use time::Date;

use crate::error::AppError;

/// Tanggal dan bulan lahir yang sudah dicek.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Birthday {
    pub day: i16,
    pub month: i16,
}

/// Hari terakhir tiap bulan; Februari 29 supaya yang lahir 29 Februari bisa dicatat.
fn last_day(month: i32) -> i32 {
    match month {
        2 => 29,
        4 | 6 | 9 | 11 => 30,
        _ => 31,
    }
}

/// Kosong berdua berarti tidak diisi. Terisi sebelah, atau tanggal yang tidak ada, ditolak.
pub fn clean(day: Option<i32>, month: Option<i32>) -> Result<Option<Birthday>, AppError> {
    match (day, month) {
        (None, None) => Ok(None),
        (Some(d), Some(m)) if (1..=12).contains(&m) && (1..=last_day(m)).contains(&d) => {
            // Aman: sudah dibatasi 1..=31 dan 1..=12.
            Ok(Some(Birthday {
                day: d as i16,
                month: m as i16,
            }))
        }
        (Some(_), Some(_)) => Err(AppError::InvalidInput(
            "Tanggal ulang tahun tidak ada. Cek lagi tanggal dan bulannya.",
        )),
        _ => Err(AppError::InvalidInput(
            "Isi tanggal dan bulan ulang tahun, atau kosongkan keduanya.",
        )),
    }
}

/// Tanggal-bulan yang dirayakan pada `today`. Di tahun bukan kabisat, yang lahir 29 Februari
/// ikut dirayakan 28 Februari.
pub fn celebrated_on(today: Date) -> Vec<Birthday> {
    let month = u8::from(today.month()) as i16;
    let day = today.day() as i16;
    let mut out = vec![Birthday { day, month }];
    if month == 2 && day == 28 && !time::util::is_leap_year(today.year()) {
        out.push(Birthday { day: 29, month: 2 });
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use time::macros::date;

    #[test]
    fn isian_ulang_tahun() {
        assert_eq!(clean(None, None).unwrap(), None);
        assert_eq!(
            clean(Some(29), Some(2)).unwrap(),
            Some(Birthday { day: 29, month: 2 })
        );
        assert_eq!(
            clean(Some(31), Some(12)).unwrap(),
            Some(Birthday { day: 31, month: 12 })
        );
        for (d, m) in [
            (Some(30), Some(2)),
            (Some(31), Some(4)),
            (Some(0), Some(1)),
            (Some(1), Some(13)),
        ] {
            assert!(clean(d, m).is_err(), "{d:?}/{m:?}");
        }
        assert!(clean(Some(5), None).is_err());
        assert!(clean(None, Some(5)).is_err());
    }

    #[test]
    fn yang_dirayakan_hari_ini() {
        assert_eq!(
            celebrated_on(date!(2026 - 12 - 07)),
            vec![Birthday { day: 7, month: 12 }]
        );
        // 2027 bukan kabisat: 29 Februari ikut 28 Februari.
        assert_eq!(
            celebrated_on(date!(2027 - 02 - 28)),
            vec![
                Birthday { day: 28, month: 2 },
                Birthday { day: 29, month: 2 }
            ]
        );
        // 2028 kabisat: 29 Februari dirayakan di harinya sendiri.
        assert_eq!(
            celebrated_on(date!(2028 - 02 - 28)),
            vec![Birthday { day: 28, month: 2 }]
        );
    }
}
