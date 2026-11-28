# 🎨 Kangtimpa — Interactive HTML5 Canvas Studio & Client-Side Image Forensics

[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.x-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

---

## 💡 Apa Itu Kangtimpa? (Penjelasan Mudah untuk Orang Awam)

**Kangtimpa** adalah aplikasi web ringan dengan dua fungsi utama yang berjalan **100% langsung di browser Anda** (tanpa perlu mengunggah foto ke server luar, sehingga lebih cepat dan menjaga privasi):

1. **Studio Edit Gambar Multi-Layer:** Tambahkan teks, kotak penutup, stiker, coretan kuas, ambil warna (*eyedropper*), perbesar/perkecil (*zoom*), batal/ulangi (*Undo/Redo*), lalu simpan ke PNG/JPEG.
2. **Alat Cek Indikasi Editan / Tempelan Gambar (*Image Forensics*):** Membantu memeriksa secara cepat apakah sebuah gambar (misalnya meme tempelan, tangkapan layar, atau foto) memiliki bekas tempelan/suntingan dengan menampilkan **peta warna area mencurigakan** langsung di browser.

---

## 🔬 Cara Kerja Teknis di Balik Layar

- **Multi-Layer HTML5 Canvas Engine (`React 19 + TypeScript`):** Arsitektur modular terdiri dari 31 berkas TypeScript/React dengan manajemen *state* lapisan dan riwayat *immutable Undo/Redo*.
- **Analisis Piksel Forensik Client-Side (`mlDetector.ts`):** Memproses `ImageData` HTML5 Canvas secara langsung di memori browser menggunakan:
  - **JPEG Error Level Analysis (ELA):** Mengukur perbedaan tingkat kompresi ulang JPEG untuk menyoroti area yang disunting atau ditempel belakangan.
  - **Sobel Edge Gradient Filter:** Mendeteksi anomali ketajaman tepi frekuensi tinggi di sekitar batas tempelan.
  - **Low-Variance Patch Scanner:** Mengenali blok warna datar yang tidak wajar (ciri khas penimpaan teks/kotak penutup) lalu menandainya pada *anomaly heatmap*.

---

## 🚀 Cara Menjalankan di Komputer Lokal

```bash
# 1. Clone repositori
git clone https://github.com/dawooodd/Kangtimpa.git
cd Kangtimpa

# 2. Pasang dependensi
npm install

# 3. Jalankan server pengembangan
npm run dev
```

Buka `http://localhost:5173` di browser Anda. Untuk build produksi, jalankan `npm run build`.

---

Dikembangkan oleh **Muchammad Nasich** (`github.com/dawooodd`).
