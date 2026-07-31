# 🤖 AI Customer Sentiment Analyzer & Automated CS Response Generator

[![Platform - IBM Bob](https://img.shields.io/badge/Platform-IBM%20Bob-blue)](https://www.ibm.com)
[![Tech Stack](https://img.shields.io/badge/Tech%20Stack-HTML5%20%7C%20TailwindCSS%20%7C%20VanillaJS-orange)]()

Aplikasi web interaktif berbasis **AI Agent** yang dirancang untuk mengotomatisasi pemrosesan ulasan pelanggan e-commerce. Aplikasi ini mengekstrak sentimen ulasan, merumuskan rekomendasi tindakan perbaikan internal, serta menghasilkan draf balasan *Customer Service* secara instan.

---

## 📌 Ringkasan Project

Membaca dan menganalisis ulasan pelanggan secara manual memakan waktu lama dan rentan terhadap ketidakakuratan. Project ini memanfaatkan **Arsitektur Prompt Bertingkat (*Prompt Layering*)** pada platform **IBM Bob** untuk:
1. Membaca ulasan pelanggan dan mengklasifikasikan sentimen secara otomatis.
2. Menyusun ringkasan naratif mengenai kualitas produk, harga, dan layanan.
3. Merumuskan tabel *Action Items* terstruktur untuk tim internal (*Product, Quality Control, Logistics, CS*).
4. Menghasilkan draf balasan *Customer Service* yang sopan, ramah, dan berempati.

---

## ✨ Fitur Utama

* 📊 **KPI Dashboard & Chart Visualisation:** Displays indikator statistik utama dan grafik *Doughnut Chart* (Chart.js) untuk distribusi sentimen/dimensi.
* ⚡ **Preset Data Dummy (Quick Test Buttons):** Pilihan tombol ulasan sampel (*Positif, Negatif, Netral*) untuk pengujian cepat 1-klik tanpa pengetikan manual.
* 🧠 **Multi-Layer AI Logic:**
  * **Layer 1 (Sentiment Analyst):** Klasifikasi sentimen (*Positive / Neutral / Negative*) dan ringkasan naratif formal.
  * **Layer 2A (Strategic Action Items):** Tabel rekomendasi perbaikan internal yang dikelompokkan berdasarkan prioritas (*High / Medium / Low*).
  * **Layer 2B (CS Auto-Reply Generator):** Draf respon otomatis untuk pembeli yang dilengkapi fitur *Copy to Clipboard*.
* 📱 **Mobile-First & Responsive UI:** Antarmuka modern menggunakan Tailwind CSS, *soft shadow*, *hover effect*, dan animasi *loading state*.

---

## 🛠️ Tech Stack

* **Frontend:** HTML5, Tailwind CSS (via CDN), Vanilla JavaScript (ES6)
* **Visualization:** Chart.js 4.4
* **AI Engine & Logic:** IBM Bob (Prompt Layering Architecture)

---

## 🧠 Arsitektur Prompt (Prompt Layering)

```text
[ Input Teks Ulasan / Preset Dummy ]
                  │
                  ▼
      ┌────────────────────────┐
      │   LAYER 1 AI AGENT     │ ──► Evaluasi: Kualitas, Performa, Harga, Logistik
      │   (Sentiment Analyst)  │ ──► Output: Status Sentimen + Ringkasan Naratif
      └────────────────────────┘
                  │
                  ▼
      ┌────────────────────────┐
      │   LAYER 2 AI AGENT     │ ──► Layer 2A: Tabel Action Items (Prioritas High/Medium/Low)
      │ (Product & CS Lead)    │ ──► Layer 2B: Draf Balasan CS Otomatis
      └────────────────────────┘
