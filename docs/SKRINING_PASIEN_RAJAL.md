# Checklist Skrining Pasien Rawat Jalan

Formulir ini tersedia melalui halaman skrining dan widget kucing **Info Poliklinik** pada halaman jadwal tanpa login. Form digital mengikuti lembar skrining rumah sakit, menyimpan arsip menurut ruangan, dan mendukung cetak serta unduh PDF/Word. No. RM digunakan sebagai kunci untuk mengisi kembali identitas yang pernah disimpan, tetapi tidak dicetak agar tata letak lembar tetap sama. Identitas pasien disimpan satu kali pada tabel `pasien_identitas`; skrining dan serah-terima tetap menjadi dokumen terpisah yang merujuk ke No. RM yang sama.

Saat skrining baru dengan kategori **MERAH** atau **ORANGE** disimpan, formulir **Serah Terima Pasien Antar Unit** terbuka otomatis. Identitas pasien, No. RM, tanggal, kategori, gejala terpilih, dan tindak lanjut awal diteruskan ke formulir serah-terima. Pengisian No. RM pada kedua formulir juga mencari identitas pasien yang sudah tersimpan di ruangan tersebut.

Setelah form skrining biasa disimpan, tombol cetak, unduh PDF, dan unduh Word tersedia dalam orientasi A4 landscape agar kop dan tabel skrining lebar seperti formulir acuan. Untuk kategori **MERAH/ORANGE**, tombol cetak dan PDF pada form serah-terima menghasilkan dua halaman: skrining landscape terlebih dahulu, lalu serah-terima portrait. Tombol Word Skrining tersedia di form serah-terima dan menggunakan orientasi landscape.

Pencarian identitas publik memerlukan pilihan ruangan dan No. RM yang cocok persis. Alamat dapat disalin dari e-RM ke form serah-terima; saat dokumen disimpan, alamat tersimpan bersama identitas sehingga dapat diisi otomatis pada kunjungan berikutnya di ruangan yang sama. Arsip daftar dokumen tidak ditampilkan dalam mode publik.

Petugas skrining menggambar tanda tangan digital lalu mengisi nama di bawahnya. Garis tetap tersimpan saat pena/kursor diangkat dan dapat dilanjutkan dengan goresan berikutnya. Tanda tangan tersimpan bersama arsip dan akan terisi kembali saat nama yang sama dimasukkan di ruangan yang sama. Mode ini tidak memverifikasi pemilik nama: siapa pun yang dapat membuka form dapat meminta tanda tangan tersimpan dengan mengetik nama petugas. Form dan pencarian identitas juga dapat diakses tanpa login; batasi tautan ke jaringan/intranet rumah sakit sesuai kebijakan privasi.

Setelah pembaruan ini, jalankan kembali migrasi tabel dengan lingkungan Turso yang sama dengan aplikasi (skrip aman dijalankan ulang):

```powershell
node scripts/migrate_skrining_pasien_rajal.mjs
```
