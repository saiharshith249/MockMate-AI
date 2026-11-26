# MockMate AI

AI mock-interview web app: upload a resume for an ATS check, pick a
domain / difficulty, do a system check, then a 10-question spoken
interview with per-answer AI scoring and an end-of-interview report.

Frontend: React 19 + Vite. Backend: FastAPI (Python).
AI: Groq (`openai/gpt-oss-120b`) for questions + answer evaluation.
Resume analysis: Gemini when `USE_GEMINI=true` and a key is set,
otherwise an honest keyword-based estimate (see below).
Database / storage: Supabase — table `resumes` + Storage bucket `resumes`.

> **Security — read first:** the original zip contained real keys in
> `backend/.env` and `frontend/.env`. Those files have been **removed**
> from this copy. **Rotate the old Groq API key and the old Supabase
> secret/service key** (Groq dashboard / Supabase project settings)
> before you use new ones. Never commit `.env` again — both
> `.gitignore` files now exclude it. Use the `.env.example` files.

## Quick start (local)

### 1. Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env       # fill in GROQ_API_KEY, SUPABASE_URL,
                           # SUPABASE_SECRET_KEY
uvicorn main:app --reload --port 8000
```

Health check: http://127.0.0.1:8000/api/health

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env       # fill in VITE_SUPABASE_URL,
                           # VITE_SUPABASE_ANON_KEY
                           # VITE_API_URL defaults to http://127.0.0.1:8000
npm run dev                # http://localhost:5177
```

## Supabase setup (required for resume upload)

The project must have:

- Table `resumes` with columns `id`, `user_id`, `file_name`,
  `file_path`, `extracted_text`, `ats_score`, `ai_suggestions`,
  `analysis_status`
- Storage bucket `resumes` with an upload policy

If either is missing, Dashboard resume upload fails at step 1.
This was **not verified** in this fix pass — it needs your (rotated)
Supabase credentials to check.

## Resume analysis — Gemini on or off?

- `USE_GEMINI=false` (default): `analyze_resume()` returns the
  keyword-based fallback. Its output now says clearly
  "Keyword-based estimate — not AI analysis", so the score is never
  presented as AI analysis.
- `USE_GEMINI=true` + a real `GEMINI_API_KEY`: Gemini is used
  (`gemini-3.6-flash` in `resume_analyzer.py` / `main.py`).
  **Verify that model name exists** for your Gemini account first —
  if it does not, every Gemini call fails. If Gemini returns no
  parsable `ATS Score: N/100`, the code now falls back to the
  keyword estimate instead of writing a null score to Supabase.

## What was fixed in this pass (must-fix only)

1. `backend/requirements.txt` created (pinned versions, including
   `python-multipart`, which `Form`/`File` endpoints require).
2. Committed `.env` files removed; `backend/.gitignore` created and
   `frontend/.gitignore` now excludes `.env`; `.env.example`
   files added for both sides.
3. One API base URL: `frontend/src/services/api.js` now reads
   `VITE_API_URL` (default `http://127.0.0.1:8000`). Dashboard and
   Interview pages now use that shared client instead of a relative
   `/api/...` path (Vite-proxy-only) and hardcoded
   `http://127.0.0.1:8000` URLs. The Vite dev proxy target follows
   the same variable.
4. `resume_analyzer.py`: removed the duplicated `GEMINI_API_KEY`
   read; a Gemini reply with no parsable score now falls back
   instead of returning `ats_score: null`; the fallback is labelled
   honestly and its score is clamped to 0–100.
5. CORS in `backend/main.py` is now driven by `FRONTEND_ORIGINS`
   (comma-separated, localhost defaults) instead of a hardcoded
   localhost-only list — add your deployed frontend origin there.
6. Backend no longer prints interview questions / answers or
   resume text to stdout.
7. Page title changed from `frontend` to `MockMate AI`.

## Still NOT fixed (next steps, from the analysis report)

- Login / Register pages exist but are not routed, linked, or
  guarded; resumes are saved with `user_id: null`.
- Eye contact is always 0 (MediaPipe installed, never used).
- Interviews / reports are never saved; Dashboard stats
  (Interviews, Best Score, Average) are hardcoded placeholders.
- Report has no download / PDF / print; no date, domain, or
  difficulty shown.
- Interview flow bugs: timer expiry loses the in-progress answer,
  going back loses the answer, evaluation is blocking with no
  loading state, 5 minutes for 10 questions is unrealistic.
- No deployment config (Dockerfile / Render / Vercel) yet; use
  the Vercel frontend + Render backend pattern with `VITE_API_URL`
  and `FRONTEND_ORIGINS` set for the deployed origin.
