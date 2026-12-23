# Proxima Class ERP — Parents Portal (Marks & Academic Performance)

IBM Carbon Design System frontend (Next.js) + Python FastAPI backend (SQLite + ReportLab PDF generation).

## Architecture
- **Frontend (`src/`)**: Next.js 15 + React 18 + IBM Carbon (`@carbon/react`, `@carbon/styles`, `@carbon/icons-react`). Proxies `/api/*` to FastAPI via [next.config.ts](next.config.ts).
- **Backend (`backend/`)**: FastAPI + Pydantic + SQLite (`backend/data/proxima_portal.db`) + ReportLab PDF export (`backend/app/main.py`).

## Run Locally (`localhost`)

### 1. Start FastAPI Backend (`http://127.0.0.1:8000`)
```powershell
python -m venv backend\.venv
backend\.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt
uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

### 2. Start IBM Carbon Frontend (`http://localhost:3000`)
```powershell
npm install
npm run dev
```

### 3. Run Backend Tests
```powershell
python -m unittest discover -s backend/tests -v
```

## Demo Credentials
- **Multi-Ward Parent:** `parent.sharma` / `Parent@123` (Aarav Sharma & Ananya Sharma)
- **Single-Ward Parent (Access Isolation):** `parent.verma` / `Parent@123` (Rohan Verma)
- **Exam Controller / Faculty (Publish & Update Marks):** `faculty.admin` / `Faculty@123`
