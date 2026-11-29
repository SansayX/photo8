# Bilik Foto

Photobooth online yang jalan langsung di browser (HTML, CSS, JavaScript murni). Kamera dibuka lewat browser, foto diambil dengan hitung mundur, lalu disusun jadi strip dengan frame warna seperti Dongker dan Alkateri. Hasilnya bisa diunduh sebagai PNG. Semua diproses di perangkat pengguna, tidak ada foto yang dikirim ke server.

## Isi proyek

```
photobooth/
  index.html
  style.css
  script.js
  README.md
```

## Yang bisa kamu ganti

Semua pengaturan ada di bagian atas `script.js`:

- `FRAMES`: daftar frame. Tiga yang pertama bertema band (Alkateri, Dongker, Skena Bandung), sisanya warna polos (nama dan kode hex). Frame bertema memakai properti `tema`, yang gambarnya diatur di objek `TEMA` dalam `script.js`.
- `LAYOUTS`: susunan foto di dalam strip (kolom dan baris).
- `FOTO_W`, `FOTO_H`, `PAD`, `GAP`, `FOOTER`: ukuran hasil gambar.

Nama brand ada di `index.html` dan tulisan bawaan strip ada di `state.caption` pada `script.js`.

## Soal frame bertema band

Frame Alkateri, Dongker, dan Skena Bandung adalah karya penggemar yang terinspirasi karakter musik mereka (kabut shoegaze dan post-rock untuk Alkateri, zine punk 70-an untuk Dongker). Tidak ada logo, sampul album, atau foto resmi yang dipakai. Kalau mau dipakai untuk acara atau dijual, sebaiknya minta izin ke bandnya dulu.

## Penting soal kamera

Browser hanya mengizinkan akses kamera lewat HTTPS atau `localhost`. Vercel otomatis memakai HTTPS, jadi aman. Kalau membuka file `index.html` langsung dari folder (alamat `file://`), kamera biasanya diblokir. Gunakan server lokal:

```bash
npx serve .
```

lalu buka alamat yang muncul, biasanya `http://localhost:3000`.

## Upload ke GitHub

Buat dulu repository kosong bernama `photobooth` di github.com/new, lalu:

```bash
cd photobooth
git init
git add .
git commit -m "Photobooth pertama"
git branch -M main
git remote add origin https://github.com/USERNAME/photobooth.git
git push -u origin main
```

Ganti `USERNAME` dengan username GitHub kamu.

## Deploy ke Vercel

1. Masuk ke vercel.com dan login dengan akun GitHub.
2. Klik **Add New**, pilih **Project**.
3. Pilih repository `photobooth`, klik **Import**.
4. Framework Preset biarkan **Other**. Build Command dan Output Directory dikosongkan.
5. Klik **Deploy**. Beberapa detik kemudian situsmu live di alamat `nama-proyek.vercel.app`.

Setiap `git push` ke branch `main` akan memperbarui situs secara otomatis.
