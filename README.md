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

## Portals & modules

One unified sign-in (`/`) routes by role. Teacher modules are the write
side; student/parent modules are authenticated read views over the same
data, so published marks and marked attendance are what students and
parents see.

| Role | Route | Module |
| --- | --- | --- |
| Teacher | `/teacher` | Dashboard, create class, add student |
| Teacher | `/attendance`, `/marks`, `/materials`, `/teacher-hub`, `/academic-calendar` | Attendance, marks & results, materials, announcements/assignments, calendar |
| Teacher | `/teacher/chatbox` | Parent messages inbox |
| Student | `/student` | Dashboard |
| Student | `/student/attendance`, `/student/marks`, `/student/timetable`, `/student/notifications`, `/student/materials` | Attendance report, published marks + report-card PDF, timetable (CSV/print), notifications, study materials |
| Parent | `/parent` | Linked students + module tiles |
| Parent | `/parent/attendance`, `/parent/marks`, `/parent/chatbox` | Ward attendance, ward marks & progress, teacher messaging |

API notes:

- All endpoints are under `/api/v1`. `NEXT_PUBLIC_API_URL` may include or
  omit the `/api/v1` suffix; the frontend normalizes it in `src/lib/api.ts`.
- Teacher module endpoints require a teacher bearer token; student/parent
  endpoints are scoped to the authenticated identity (a parent can only
  access students linked in `parent_students`).
- Demo student/parent accounts exist for the class showcase. Set
  `DEMO_AUTH_ENABLED=false` and a long random `AUTH_SECRET` on the backend
  for a real deployment.
- Marks/attendance/teacher-hub/chat state is currently in-process on the
  backend (lost on restart); Supabase tables for parent links, chat,
  notifications and timetable slots are in `supabase/migrations/`.

## Deployment

- Frontend: Vercel project `proxima-class-erp-project` (Root Directory
  `frontend`), live at https://proxima-erp.vercel.app — set
  `NEXT_PUBLIC_API_URL` to the Render API URL.
- Backend: Render blueprint in `render.yaml`
  (`proxima-class-erp-api`, health check `/api/v1/health`) — set
  `SUPABASE_URL`, `SUPABASE_KEY`, `FRONTEND_URL` and `AUTH_SECRET`.
