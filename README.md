# LamarKu Pro — Pelacak Lamaran Kerja, AI Email → WA & Supabase

## Fitur Utama
- **Web App (`index.html`)**: Dashboard KPI & grafik status, tampilan Tabel & Kanban, penanda Follow-Up (>14 hari tanpa respons) + template pesan HRD (ID/EN), jadwal interview + tombol simpan ke Google Calendar, Kalkulator Gaji Bersih (Take-Home Pay) & perbandingan offering, serta simulator notifikasi WA.
- **Backend Vercel (`api/`)**:
  - `api/check-email.js`: Mengecek email Gmail belum dibaca, meringkas panggilan kerja pakai **Gemini AI** (`GEMINI_API_KEY`), mengirim notifikasi WhatsApp via **Fonnte**, dan otomatis menyimpan/memperbarui status ke **Supabase**.
  - `api/remind-interview.js`: Mengirim pengingat WhatsApp H-1 sebelum jadwal interview.
  - `api/jobs.js`: REST API CRUD lamaran kerja terhubung ke Supabase.
  - `api/send-wa.js`: Endpoint tes kirim pesan WhatsApp.

## Langkah Deploy ke Vercel
1. **Setup Database Supabase:**
   - Buat project gratis di [supabase.com](https://supabase.com), buka **SQL Editor**, lalu jalankan isi file `supabase-schema.sql`.
   - Salin `Project URL` (`SUPABASE_URL`) dan `service_role` key (`SUPABASE_SERVICE_ROLE_KEY`).
2. **Siapkan Token Fonnte & Gemini API:**
   - Daftar di [fonnte.com](https://fonnte.com), hubungkan WhatsApp via scan QR, lalu salin API Token (`FONNTE_TOKEN`).
   - Dapatkan API Key gratis di [aistudio.google.com](https://aistudio.google.com) (`GEMINI_API_KEY`).
3. **Siapkan Gmail API OAuth2:**
   - Aktifkan **Gmail API** di Google Cloud Console, buat OAuth Client ID, dan ambil `GMAIL_REFRESH_TOKEN` via OAuth 2.0 Playground (`https://www.googleapis.com/auth/gmail.modify`).
4. **Deploy ke Vercel:**
   - Upload folder ini ke GitHub dan import di [vercel.com](https://vercel.com) (atau jalankan `npx vercel --prod`).
   - Masukkan semua variabel dari `.env.example` ke **Project Settings → Environment Variables**.
   - Untuk pengecekan email setiap 5 menit secara gratis di Vercel Hobby, gunakan **cron-job.org** memanggil `https://nama-app.vercel.app/api/check-email?secret=CRON_SECRET`.
# lamarku-web
