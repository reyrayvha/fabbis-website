//! Ekspor pendaftar satu periode ke file Excel (`.xlsx`).
//!
//! Semua isian ditulis sebagai teks (bukan rumus), jadi isian seperti `=HYPERLINK(...)`
//! dari formulir publik tidak pernah dijalankan Excel. NIM dan WhatsApp juga teks,
//! supaya angka nol di depan dan panjangnya tidak berubah.

use rust_xlsxwriter::{Format, Workbook, XlsxError};
use time::{OffsetDateTime, UtcOffset, macros::format_description};

use crate::repositories::registrations::{AdminRegistration, BasketPosition, RegistrationStatus};

/// Batas baris per unduhan.
pub const MAX_ROWS: usize = 5000;

const HEADERS: [(&str, f64); 10] = [
    ("No", 6.0),
    ("Tanggal daftar (WIB)", 20.0),
    ("NIM", 16.0),
    ("Nama", 30.0),
    ("Jurusan", 30.0),
    ("Angkatan", 10.0),
    ("WhatsApp", 18.0),
    ("Posisi", 10.0),
    ("Pengalaman", 50.0),
    ("Status", 24.0),
];

fn wib(at: OffsetDateTime) -> String {
    let offset = UtcOffset::from_hms(7, 0, 0).expect("offset WIB valid");
    at.to_offset(offset)
        .format(format_description!("[day]-[month]-[year] [hour]:[minute]"))
        .unwrap_or_default()
}

fn position(p: Option<BasketPosition>) -> &'static str {
    match p {
        Some(BasketPosition::PG) => "PG",
        Some(BasketPosition::SG) => "SG",
        Some(BasketPosition::SF) => "SF",
        Some(BasketPosition::PF) => "PF",
        Some(BasketPosition::C) => "C",
        None => "",
    }
}

fn status(s: RegistrationStatus) -> &'static str {
    match s {
        RegistrationStatus::Terdaftar => "Terdaftar",
        RegistrationStatus::HadirTe => "Hadir Tour and Exhibition",
        RegistrationStatus::Anggota => "Anggota",
    }
}

/// Lembar "Pendaftar" berisi baris judul tebal (terkunci saat scroll, bersaring) lalu satu baris per pendaftar.
pub fn build(rows: &[AdminRegistration]) -> Result<Vec<u8>, XlsxError> {
    let mut workbook = Workbook::new();
    let sheet = workbook.add_worksheet();
    sheet.set_name("Pendaftar")?;
    let bold = Format::new().set_bold();
    for (col, (title, width)) in (0u16..).zip(HEADERS) {
        sheet.write_string_with_format(0, col, title, &bold)?;
        sheet.set_column_width(col, width)?;
    }
    for (row, (i, r)) in (1u32..).zip(rows.iter().enumerate()) {
        sheet.write_number(row, 0, (i + 1) as f64)?;
        sheet.write_string(row, 1, wib(r.created_at))?;
        sheet.write_string(row, 2, &r.nim)?;
        sheet.write_string(row, 3, &r.full_name)?;
        sheet.write_string(row, 4, &r.major)?;
        sheet.write_number(row, 5, f64::from(r.cohort_year))?;
        sheet.write_string(row, 6, format!("+{}", r.whatsapp))?;
        sheet.write_string(row, 7, position(r.preferred_position))?;
        sheet.write_string(row, 8, r.experience.as_deref().unwrap_or(""))?;
        sheet.write_string(row, 9, status(r.status))?;
    }
    sheet.set_freeze_panes(1, 0)?;
    let last_row = u32::try_from(rows.len()).unwrap_or(u32::MAX);
    sheet.autofilter(0, 0, last_row, HEADERS.len() as u16 - 1)?;
    workbook.save_to_buffer()
}

/// Nama file aman: `pendaftar-<periode>-<tanggal WIB>.xlsx`, hanya huruf, angka, dan tanda hubung.
pub fn file_name(period: &str, now: OffsetDateTime) -> String {
    let mut slug = String::new();
    for c in period.chars() {
        if c.is_ascii_alphanumeric() {
            slug.push(c.to_ascii_lowercase());
        } else if !slug.ends_with('-') && !slug.is_empty() {
            slug.push('-');
        }
    }
    let slug = slug.trim_end_matches('-');
    let slug = if slug.is_empty() { "periode" } else { slug };
    let date = now
        .to_offset(UtcOffset::from_hms(7, 0, 0).expect("offset WIB valid"))
        .date();
    format!("pendaftar-{slug}-{date}.xlsx")
}

#[cfg(test)]
mod tests {
    use super::*;
    use time::macros::datetime;

    fn sample(nim: &str, name: &str) -> AdminRegistration {
        AdminRegistration {
            id: 1,
            nim: nim.into(),
            full_name: name.into(),
            major: "Teknik Informatika".into(),
            cohort_year: 2026,
            whatsapp: "6281200000001".into(),
            preferred_position: Some(BasketPosition::PG),
            experience: None,
            birth_day: None,
            birth_month: None,
            status: RegistrationStatus::HadirTe,
            member_id: None,
            created_at: datetime!(2026-12-01 17:30 UTC),
        }
    }

    #[test]
    fn berkas_xlsx_terbentuk() {
        let bytes = build(&[sample("1267050001", "=1+1"), sample("0012", "Nama Contoh")]).unwrap();
        // File .xlsx adalah arsip ZIP.
        assert_eq!(&bytes[..2], b"PK");
        assert!(build(&[]).unwrap().len() > 100);
    }

    #[test]
    fn tanggal_dalam_wib() {
        assert_eq!(wib(datetime!(2026-12-01 17:30 UTC)), "02-12-2026 00:30");
    }

    #[test]
    fn nama_file_aman() {
        let now = datetime!(2026-12-06 18:00 UTC);
        assert_eq!(file_name("2027", now), "pendaftar-2027-2026-12-07.xlsx");
        assert_eq!(
            file_name("Periode 2027/2028 \"A\"", now),
            "pendaftar-periode-2027-2028-a-2026-12-07.xlsx"
        );
        assert_eq!(file_name("../", now), "pendaftar-periode-2026-12-07.xlsx");
    }
}
