# Karnataka Travel & Tours (Full-Stack)

This project is a working website + backend for travel and tours all over Karnataka.

## Run locally (Windows / PowerShell)

From `d:\new`:

```powershell
npm install
npm run dev
```

Then open:

- `http://localhost:5173`

## Send enquiries to your email (Gmail)

Enquiries are always saved to `data/quotes.jsonl`. To also **email you** on every enquiry:

1. Copy `.env.example` to `.env`
2. Fill:
   - `SMTP_USER=suhaspradeepkumar@gmail.com`
   - `SMTP_PASS=...` (Google **App Password**)
   - `QUOTE_TO_EMAIL=suhaspradeepkumar@gmail.com`
3. Restart the server: `npm run dev`

## What “working” means here

- The website is served by the backend
- The frontend loads data from the backend:
  - `GET /api/destinations`
  - `GET /api/packages`
- The contact form submits to the backend:
  - `POST /api/quotes` (saved to `data/quotes.jsonl`, and emailed if SMTP is configured)

## Customize

Edit `script.js`:

- `CONTACT_EMAIL` to enable mailto fallback
- `WHATSAPP_NUMBER` to show the WhatsApp floating button

