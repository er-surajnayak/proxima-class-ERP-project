# Proxima Class ERP

Monorepo for the Proxima Class ERP system using a **Next.js** frontend, **FastAPI** backend, and **Supabase** database.

## Project Structure

```text
proxima-class-ERP-project/
├── backend/          # FastAPI backend
│   ├── app/
│   │   ├── api/v1/   # API v1 routes & endpoints
│   │   ├── core/     # App configuration & settings
│   │   ├── db/       # Supabase client setup
│   │   └── main.py   # FastAPI entrypoint
│   ├── .env.example
│   └── requirements.txt
├── frontend/         # Next.js (App Router, TypeScript, Tailwind CSS)
│   ├── src/
│   └── .env.example
└── .gitignore
```

## Quick Start

### Backend (FastAPI)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload
```

### Frontend (Next.js)

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```
