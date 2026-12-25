# Kumquat Angpao

Rekan kerja dan pasangan masuk memakai ID dan kata sandi dari admin. Goyangan HP atau tombol menjatuhkan jeruk 3D. Tarik dua jari atau gunakan tombol untuk membuka jeruk dan gulungan. Satu akun menerima satu tautan ShopeePay, dapat dilihat kembali. Permainan berikutnya memberi ramalan dan menambah hitungan tanpa mengundi lagi.

## Pilihan teknis
Vite, Three.js, Express dan SQLite pada Node 24 dipilih daripada Vercel dan Supabase supaya pengujian lokal tidak memerlukan layanan cloud. Gunakan HTTPS dan disk persisten saat hosting. Adaptasi visual MIT dari huat-tree tanpa mengubah sumber.

## Distribusi
Admin mengatur penerima, ucapan, tautan khusus dan daftar acak dengan kuota awal satu. Transaksi SQLite menyimpan hasil dan penggunaan kuota bersama. Stok kosong tidak menghabiskan hak. Reset hanya untuk pengujian: tidak membatalkan pencairan di ShopeePay. Status klaim berarti tautan diberikan, bukan bukti pencairan.
