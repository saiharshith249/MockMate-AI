# MockMate AI — must-fix changes (26 Nov 2026)

Fixed copy of the `mockinterview-ai.zip` project, based on the
analysis report `MockMate_AI_Analysis_Report.md` (§6A, must-fix only).
Original extracted source was left untouched at
`mock-interview-analysis/extracted/mockinterview-ai/`.

## What changed

1. **Dependencies documented** — `backend/requirements.txt` created
   (fastapi, uvicorn, python-dotenv, python-multipart, pypdf,
   supabase, google-genai, groq — pinned). `python-multipart` was
   previously undocumented but required by every `Form`/`File`
   endpoint. Note: `google-genai` is pinned to 0.8.0, not 0.3.0 —
   0.3.0 was yanked from PyPI (Pillow CVE); 0.8.0 is the latest
   0.x with the same `client.interactions` API.
2. **Leaked secrets removed** — both committed `.env` files deleted
   from this copy. **Rotate the old Groq API key and the old
   Supabase secret/service key before using new ones.**
   `backend/.gitignore` created, `frontend/.gitignore` now excludes
   `.env` / `.env.*`. `.env.example` files added for both sides.
3. **One API base URL** — `frontend/src/services/api.js` now reads
   `VITE_API_URL` (default `http://127.0.0.1:8000`). Dashboard and
   Interview pages now use this shared client; the relative
   `/api/resume/analyze` call (Vite-proxy-only) and the hardcoded
   `http://127.0.0.1:8000` URLs in `Interview.jsx` are gone.
   `vite.config.js` proxy target follows the same variable.
4. **Resume analyzer fixed** (`backend/resume_analyzer.py`) —
   removed the duplicated `GEMINI_API_KEY` read; a Gemini reply
   with no parsable `ATS Score: N/100` now falls back instead of
   returning `ats_score: null` (which was written as null to
   Supabase); score clamped to 0–100; the fallback is now labelled
   honestly in its output: "Keyword-based estimate — not AI
   analysis". Decision: Gemini stays off by default
   (`USE_GEMINI=false`) until a real key is supplied and the
   `gemini-3.6-flash` model name is verified.
5. **CORS is env-driven** (`backend/main.py`) — origins come from
   `FRONTEND_ORIGINS` (comma-separated, localhost defaults) instead
   of a hardcoded localhost-only list. Add the deployed frontend
   origin there when deploying.
6. **Logging** — backend no longer prints interview questions /
   answers or resume text (main.py + answer_evaluator.py).
   `main.py` also now raises instead of writing a null ATS score.
7. **Title** — `frontend/index.html` title changed from `frontend`
   to `MockMate AI`.
8. **Root README** — run instructions, Supabase setup, and the
   Gemini on/off decision documented (replaces having no README).

## Verified 26 Nov 2026 (local, dummy credentials)

- `pip install -r backend/requirements.txt` succeeds; all backend
  deps import.
- FastAPI app imports; all 7 routes present; `/api/health` returns
  `{"status":"ok","project":"MockMate AI"}`; `/` returns the
  running message.
- Fallback resume analysis returns an integer ATS score (90 for
  the test resume text) with the honest "not AI analysis" label.
- Fallback question generation returns 10 questions; empty answer
  evaluates to overall 0.
- CORS preflight from `http://localhost:5177` is allowed; from an
  unrelated origin it gets no allow-origin header.
- Frontend `npm install && npm run build` succeeds (134 modules,
  title "MockMate AI" in built `index.html`).

Note: the backend test ran with dummy Supabase/Groq values in a
clean environment (no proxy vars — this machine's proxy vars break
httpx's proxy parsing inside the Supabase client). Real Supabase
calls were not tested.

## NOT verified / still needs you

- **Supabase project**: confirm table `resumes` (columns `id`,
  `user_id`, `file_name`, `file_path`, `extracted_text`,
  `ats_score`, `ai_suggestions`, `analysis_status`) and Storage
  bucket `resumes` exist, using your rotated credentials. Resume
  upload fails at step 1 if they don't.
- **Key rotation**: rotate the old Groq key + Supabase secret key,
  then fill in fresh `backend/.env` / `frontend/.env` from the
  `.env.example` files.
- **Gemini model name**: verify `gemini-3.6-flash` exists for your
  account before setting `USE_GEMINI=true`.

## Still NOT fixed (next steps)

Auth wiring, interview persistence/history, eye contact, report
export, interview-flow bugs, deployment config — see README.md.
The user has also asked for MockMate to follow the Interview IQ
pattern (Proposed System / System Architecture / Modules:
User Management, Interview Management, Speech Analysis,
NLP Answer Analysis, Visual Analysis, plus skill-gap and career
recommendation). Choice of next step (code rebuild vs slides vs
both) was still pending at packaging time.
