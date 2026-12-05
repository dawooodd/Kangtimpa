Markdown
# Kangtimpa

![React](https://img.shields.io/badge/React-19-20232A?style=flat&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-Build-646CFF?style=flat&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-UI-06B6D4?style=flat&logo=tailwindcss&logoColor=white)
![Client-Side](https://img.shields.io/badge/Forensics-100%25_Client--Side-f59e0b?style=flat)

**Kangtimpa** adalah aplikasi web untuk **mendeteksi foto timpaan (hasil editan/tempelan teks atau objek)** sekaligus **HTML5 Canvas multi-layer graphic studio** yang berjalan sepenuhnya di sisi klien (*client-side*).

Dirancang dengan pendekatan *Utility-First Minimalism*, Kangtimpa membantu pengguna awam memverifikasi keaslian sebuah gambar dalam hitungan detik—mulai dari tangkapan layar, meme viral, spanduk, hingga dokumen bergambar—tanpa perlu memahami istilah forensik digital yang rumit.

---

## Fitur Utama

### 1. Cek Foto (Deteksi Foto Timpaan Instan)
* **Pemindaian Otomatis:** Cukup *drag-and-drop* foto atau pilih dari **8 foto contoh bawaan**, sistem langsung memindai indikasi manipulasi.
* **Hasil Ramah Awam:** Menampilkan status yang jelas (**Terindikasi Timpaan** atau **Foto Asli**) lengkap dengan skor persentase keyakinan dan reaksi komentar singkat.
* **Sorotan Area Editan:** Fitur *toggle* **Tandai Area Editan** untuk melihat langsung bagian gambar yang dicurigai telah ditimpa, disertai opsi **Bersihkan Timpaan**.
* **Panel Analisis Teknis (*Progressive Disclosure*):** Data forensik mendalam disembunyikan rapi secara *default* dan dapat dibuka kapan saja, meliputi:
  * **Citra Asli** vs **Heatmap Anomali**
  * **Matrix ELA (*Error Level Analysis*)**
  * **Sobel Edge Detection**
  * **Metrik & Versi Model Aktif**

### 2. Edit Meme (Interactive HTML5 Canvas Studio)
* Kanvas interaktif berbasis **HTML5 Canvas multi-layer** untuk bereksperimen membuat atau mensimulasikan timpaan gambar secara langsung.
* Mendukung teks tipografi murni dengan *outline* kontras adaptif, *brush*, *eyedropper*, serta fitur **Timpa Teks Otomatis**.

### 3. Mode Pengembang (Data Lake & MLOps)
* Tersimpan rapi di balik ikon pengaturan (**Mode Pengembang**) agar antarmuka utama tetap bersih bagi pengguna umum.
* **Data Lake & Polite Crawler (`robots.txt`):** Inspeksi aturan `robots.txt` dan kurasi dataset terbuka (*Wikimedia Commons, Openverse, Internet Archive, Kaggle, Imgflip, GitHub*) dengan filter SFW dan deduplikasi *perceptual hash* (pHash).
* **Pelatihan Ulang Model (*MLOps*):** Simulasi *retraining* model multi-epoch untuk memperbarui bobot detektor secara *real-time*.

---

## Cara Kerja Deteksi

Kangtimpa menganalisis anomali piksel langsung di browser menggunakan kombinasi beberapa teknik *computer vision* dan forensik citra:

| Metode | Fungsi Utama |
| :--- | :--- |
| **JPEG Error Level Analysis (ELA)** | Membandingkan tingkat kompresi ulang JPEG untuk menemukan area gambar yang baru disunting atau ditempel dari sumber berbeda. |
| **Sobel Edge Detection** | Mendeteksi lonjakan gradien tepi tajam yang sering muncul di sekitar teks tempelan, kotak penutup, atau potongan objek. |
| **Anomali Patch & Varians Warna** | Mengidentifikasi blok warna solid tidak wajar yang biasa dipakai untuk menutupi teks asli sebelum ditimpa teks baru. |

---

## Tech Stack

* **Frontend:** React 19, TypeScript
* **Styling:** Tailwind CSS (Tema gelap minimalis *Charcoal* `#09090b` & aksen *Amber* `#f59e0b`)
* **Graphics & Forensics:** HTML5 Canvas API (Pixel Manipulation, ELA, Sobel Filter)
* **Build Tool:** Vite

---

## Instalasi & Menjalankan Secara Lokal

Pastikan **Node.js** (disarankan versi 18+) sudah terpasang di perangkat Anda.

```bash
# 1. Clone repositori
git clone [https://github.com/dawooodd/Kangtimpa.git](https://github.com/dawooodd/Kangtimpa.git)
cd Kangtimpa

# 2. Instal dependensi
npm install

# 3. Salin konfigurasi environment (jika dibutuhkan)
cp .env.example .env

# 4. Jalankan server pengembangan
npm run dev
Aplikasi akan berjalan secara lokal (biasanya di http://localhost:5173 atau http://localhost:3000).

Untuk mem-build versi produksi:

Bash
npm run build
npm run preview
Struktur Proyek
Plaintext
Kangtimpa/
├── public/           # Aset statis dan gambar contoh bawaan
├── src/              # Kode sumber utama React, komponen UI, dan engine forensik
├── index.html        # Entry HTML aplikasi
├── vite.config.ts    # Konfigurasi bundler Vite
├── tsconfig.json     # Konfigurasi TypeScript
└── package.json      # Daftar dependensi dan skrip NPM
Privasi & Batasan
Privasi Terjaga: Analisis forensik citra (ELA & Sobel) dieksekusi langsung di browser pengguna (client-side). Foto yang diunggah untuk diperiksa tidak dikirim atau disimpan ke server pihak ketiga.

Batasan Forensik: Hasil deteksi bersifat indikator probabilistik berbasis pola kompresi dan tepi piksel. Foto yang telah mengalami kompresi berulang (misalnya diteruskan berkali-kali lewat WhatsApp atau media sosial) dapat memengaruhi akurasi ELA, sehingga hasil analisis sebaiknya digunakan sebagai alat bantu verifikasi awal, bukan bukti forensik hukum yang mutlak.

Kontributor
Dibangun oleh @dawooodd.


---

**Tips biar README makin menarik di GitHub:**
Tambahkan 1–2 tangkapan layar tampilan **Cek Foto** (halaman upload & hasil deteksi dengan overlay) ke folder `public/`, lalu sisipkan tepat di bawah paragraf pembuka README menggunakan format `![Preview Kangtimpa](./public/nama-screenshot.png)` agar pengunjung langsung melihat wujud aplikasinya.

<ElicitationsGroup message="Mau sekalian lengkapi dokumentasi repositorinya?">
  <Elicitation label="Buatkan versi README bahasa Inggris untuk portofolio global" query="Terjemahkan dan adaptasikan README Kangtimpa di atas ke bahasa Inggris yang natural untuk portofolio GitHub internasional."/>
  <Elicitation label="Tambahkan bagian demo live dan panduan kontribusi" query="Tambahkan bagian Live Demo, FAQ untuk pengguna awam, dan panduan Contributing ke README Kangtimpa."/>
</ElicitationsGroup>
