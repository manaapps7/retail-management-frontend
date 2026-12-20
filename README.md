# Retail Manager: Frontend

React + Vite web app for the Retail Management System API. Light theme, fully responsive.

## Run

```bash
copy .env.example .env      # (macOS/Linux: cp .env.example .env)
npm install
npm run dev                 # http://localhost:3000
```

`.env` -> `VITE_API_URL=http://127.0.0.1:8000` (the FastAPI backend).
Production build: `npm run build` (output in `dist/`).

Supabase -> Authentication -> URL Configuration -> **Site URL** = `http://localhost:3000`
(your public URL in production) so email-confirmation links open this app.

## Invoice templates

Invoice -> pick **Modern**, **Classic** (GST-style tax invoice) or **Receipt** (80mm thermal),
then **Print** (A4 / 80mm) or **Download PDF** (server-generated). Your template choice is remembered.
Templates live in `src/InvoiceTemplate.jsx` and their styles in `src/styles.css` (`.t-modern`, `.t-classic`, `.t-receipt`).
