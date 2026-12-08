# BriefReady Frontend

Basic React + Vite client for the BriefReady API. It lets a user submit a client request, inspect verified findings, edit the generated brief, check off follow-up questions, use vague-word suggestions, copy or download the brief as JSON, and reopen/delete saved analyses.

## Run locally

Start the backend in one PowerShell window:

```powershell
cd D:\SEM5\BriefReady\backend
npm start
```

Start the frontend in another:

```powershell
cd D:\SEM5\BriefReady\frontend
Copy-Item .env.example .env.local
npm install
npm run dev
```

Open the Vite URL (usually `http://localhost:5173`). The client sends requests to `VITE_API_URL`, which defaults to `http://localhost:3001`. If the backend runs elsewhere, update `frontend/.env.local` and restart Vite. The backend's `CLIENT_ORIGIN` must include the Vite origin. Analyses are stored in `backend/data/briefready.sqlite`; the Recent analyses panel can reopen or delete saved records.

## Build

```powershell
npm run build
npm run preview
```
