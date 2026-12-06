//! Ekspor alumni ke file Excel (`.xlsx`), misalnya untuk undangan reuni.
//!
//! Semua isian ditulis sebagai teks (bukan rumus), jadi isian dari formulir publik seperti
//! `=HYPERLINK(...)` tidak pernah dijalankan Excel.

use rust_xlsxwriter::{Format, Workbook, XlsxError};
use time::{OffsetDateTime, UtcOffset};

use crate::repositories::alumni::AdminAlumnus;

/// Batas baris per unduhan.
pub const MAX_ROWS: usize = 5000;

const HEADERS: [(&str, f64); 10] = [
    ("No", 6.0),
    ("Nama", 30.0),
    ("Angkatan", 10.0),
    ("Tahun lulus", 12.0),
    ("Jurusan", 28.0),
    ("NIM", 16.0),
    ("WhatsApp", 18.0),
    ("Kota", 20.0),
    ("Pekerjaan", 30.0),
    ("Tampil di situs", 16.0),
];

fn year(y: Option<i16>) -> String {
    y.map(|y| y.to_string()).unwrap_or_default()
}

/// Lembar "Alumni": baris judul tebal (terkunci saat scroll, bersaring) lalu satu baris per alumni.
pub fn build(rows: &[AdminAlumnus]) -> Result<Vec<u8>, XlsxError> {
    let mut workbook = Workbook::new();
    let sheet = workbook.add_worksheet();
    sheet.set_name("Alumni")?;
    let bold = Format::new().set_bold();
    for (col, (title, width)) in (0u16..).zip(HEADERS) {
        sheet.write_string_with_format(0, col, title, &bold)?;
        sheet.set_column_width(col, width)?;
    }
    for (row, (i, a)) in (1u32..).zip(rows.iter().enumerate()) {
        sheet.write_number(row, 0, (i + 1) as f64)?;
        sheet.write_string(row, 1, &a.full_name)?;
        sheet.write_string(row, 2, year(a.cohort_year))?;
        sheet.write_string(row, 3, year(a.graduation_year))?;
        sheet.write_string(row, 4, a.major.as_deref().unwrap_or(""))?;
        sheet.write_string(row, 5, a.nim.as_deref().unwrap_or(""))?;
        let wa = a
            .whatsapp
            .as_deref()
            .map(|w| format!("+{w}"))
            .unwrap_or_default();
        sheet.write_string(row, 6, wa)?;
        sheet.write_string(row, 7, a.domicile.as_deref().unwrap_or(""))?;
        sheet.write_string(row, 8, a.occupation.as_deref().unwrap_or(""))?;
        sheet.write_string(row, 9, if a.show_details { "Ya" } else { "Tidak" })?;
    }
    sheet.set_freeze_panes(1, 0)?;
    let last_row = u32::try_from(rows.len()).unwrap_or(u32::MAX);
    sheet.autofilter(0, 0, last_row, HEADERS.len() as u16 - 1)?;
    workbook.save_to_buffer()
}

/// `alumni-fabbis-<tanggal WIB>.xlsx`.
pub fn file_name(now: OffsetDateTime) -> String {
    let date = now
        .to_offset(UtcOffset::from_hms(7, 0, 0).expect("offset WIB valid"))
        .date();
    format!("alumni-fabbis-{date}.xlsx")
}

#[cfg(test)]
mod tests {
    use super::*;
    use time::macros::datetime;

    #[test]
    fn nama_file_memakai_tanggal_wib() {
        assert_eq!(
            file_name(datetime!(2026-12-06 18:30 UTC)),
            "alumni-fabbis-2026-12-07.xlsx"
        );
    }

    #[test]
    fn file_terbentuk_tanpa_baris() {
        let bytes = build(&[]).unwrap();
        assert!(bytes.starts_with(b"PK"), "xlsx adalah arsip zip");
    }
}
