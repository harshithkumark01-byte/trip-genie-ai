# Trip Genie AI — Intelligent Personalized Travel Planner

**Live App:** [https://trip-genie-ai-frontend.onrender.com](https://trip-genie-ai-frontend.onrender.com)  
**Backend API:** [https://trip-genie-ai-backend.onrender.com/api/health](https://trip-genie-ai-backend.onrender.com/api/health)

Trip Genie AI is a full-stack AI Travel Planner built with **React + TypeScript + Tailwind CSS**, **Python FastAPI**, **Supabase Auth & PostgreSQL**, **Google Gemini & OpenAI APIs**, and **Google Maps (with automatic Leaflet / OpenStreetMap fallback)**.

## Features

- **AI-Powered Itinerary Generation**: Generates day-by-day itineraries with popular attractions, local hidden gems, breakfast/lunch/dinner/cafe suggestions, transit times, entry fees, and accommodation tiers in your chosen currency.
- **Interactive Maps**: Plots every stop with numbered markers and route polylines using **Google Maps JavaScript API** (when configured) or **Leaflet + OpenStreetMap** out of the box.
- **Smart Budget Management**: Breaks down accommodation, food, transport, shopping, and activities, compares against your target budget, and suggests affordable alternatives when over budget—plus one-click AI budget optimization.
- **Trip Dashboard & Inline Editing**: Save trips to Supabase, edit stop times/costs/order, add custom stops, refine days with AI, duplicate trips, mark completed/upcoming, and export to Markdown or Print.
- **User Authentication & Preferences**: Supabase Auth sign-up/sign-in and persistent home city, currency, travel styles, and light/dark mode.

---

## 1. Supabase Setup

1. Create a new project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and run the contents of [`supabase/schema.sql`](./supabase/schema.sql) to create the `profiles` and `trips` tables, triggers, and Row Level Security policies.
3. Copy your **Project URL** and **Anon Key** from **Project Settings → API**.

---

## 2. Backend Setup (FastAPI)

```powershell
cd backend
cp .env.example .env
# Edit .env with your SUPABASE_URL, SUPABASE_ANON_KEY, and GEMINI_API_KEY and/or OPENAI_API_KEY
```

Activate the virtual environment and start the API server:

```powershell
.\.venv\Scripts\uvicorn app.main:app --reload --port 8000
```

Run backend tests:

```powershell
.\.venv\Scripts\python -m pytest -v
```

---

## 3. Frontend Setup (React + Vite + TypeScript)

```powershell
cd frontend
cp .env.example .env
# Edit .env with VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, and optional VITE_GOOGLE_MAPS_API_KEY
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## 4. Production Deployment & Google Search Indexing

1. **Deploy Backend (`backend/`)**:
   - Use [`render.yaml`](./render.yaml) (Render Blueprint) or [`backend/Dockerfile`](./backend/Dockerfile) on Render, Railway, or Cloud Run.
   - Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `GEMINI_API_KEY` / `OPENAI_API_KEY`, and `FRONTEND_URL` (your deployed frontend URL without trailing slash).
2. **Deploy Frontend (`frontend/`)**:
   - Deploy `frontend/` to **Vercel** ([`frontend/vercel.json`](./frontend/vercel.json)), **Netlify / Cloudflare Pages** ([`frontend/public/_redirects`](./frontend/public/_redirects)), or **Render** via `render.yaml`.
   - Set `VITE_API_BASE_URL` to your deployed backend URL, plus `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
   - Add your deployed frontend URL to **Supabase → Authentication → URL Configuration** (`Site URL` and `Redirect URLs`).
3. **Google Search Indexing**:
   - Replace `https://your-domain.com` in [`frontend/public/robots.txt`](./frontend/public/robots.txt) and [`frontend/public/sitemap.xml`](./frontend/public/sitemap.xml) with your live domain.
   - Verify the domain in [Google Search Console](https://search.google.com/search-console) and submit `/sitemap.xml`.
