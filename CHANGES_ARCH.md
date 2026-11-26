# MockMate AI — rebuilt to the Interview IQ System Architecture (26 Nov 2026)

Built on top of the must-fix copy (`mockmate-ai-fixed.zip`).
This copy follows the Interview IQ pattern from the slides:
Proposed System / System Architecture / Modules.

## Architecture map (slide → MockMate now)

| Slide layer | MockMate implementation |
|---|---|
| Interview Interface (Web App) — AI Interviewer Avatar | `Interview.jsx` avatar panel using existing `ai-interviewer.png`, speaking/listening glow states |
| Interview Interface — adaptive questions | `POST /api/interview/next-question`: score ≥70 → harder, 40–69 → same level, <40 → easier; Groq when available, templated otherwise |
| Data Collection & Preprocessing | `backend/analysis/preprocessing.py`: clean/normalise text, tokenize, keyword extraction |
| Speech Analysis | `backend/analysis/speech_analysis.py`: words/min, filler count, fluency 0–100; frontend sends `answer_seconds` |
| Text / NLP Analysis | `backend/analysis/nlp_analysis.py`: skill extraction, relevance, TF-IDF cosine similarity (`similarity_method: "tf-idf-cosine"`), sentiment cue words |
| Visual Analysis | `frontend/src/services/visual.js` + `Interview.jsx`: MediaPipe FaceLandmarker (iris vs eye corners, 500 ms, rolling average) → live eye-contact %; `backend/analysis/visual_analysis.py` turns it into a visual score |
| AI Analysis Engine — Skill Extraction | `backend/analysis/nlp_analysis.py` + `skill_taxonomy.py` (required skills for Python, JavaScript, Java, React, Data Science, Web Development, General) |
| AI Analysis Engine — Skill-Gap Detection | `backend/analysis/skill_gap.py`: found / missing / coverage % |
| AI Analysis Engine — Career Recommendation | `backend/analysis/career_recommendation.py`: rule-based, suitability = % of role's required skills shown |
| Databases & External Data | Supabase: `resumes` (existing) + NEW `interviews` + `interview_answers` — see `backend/supabase_migrations/001_interviews.sql` (run this in Supabase SQL Editor) |
| Personalized Output | Report now has Skill-Gap Report, Career Recommendations, Speech & NLP averages, date/domain/difficulty, Print + Download (.md) |
| Candidate Dashboard | Real user name, logout, Interviews / Best / Average from `GET /api/interviews?user_id=`, Recent interviews + View history |
| User Management Module | `/login` + `/register` routed, `ProtectedRoute` guards all app pages, Login/Register redirect to `/` on success |

## New backend endpoints (`backend/analysis_router.py`)

- `POST /api/interview/analyze-answer` — Groq evaluation + speech + nlp + visual + skills + careers in one call (falls back gracefully when Groq is unavailable)
- `POST /api/interview/next-question` — adaptive follow-up question
- `POST /api/analysis/skills` — skills + gap + careers from resume text
- `POST /api/interviews/save` — persist a finished interview (+ per-answer rows, best effort)
- `GET /api/interviews?user_id=` — history, newest first, limit 20

## Honest labelling (important for Review 2)

- Similarity is **TF-IDF cosine**, not BERT. `nlp_analysis.py` has a
  deliberate `NotImplementedError` BERT seam with notes on plugging
  BERT in later — nothing claims BERT.
- Visual analysis is **MediaPipe face landmarks**, not CNN.
- Career suitability is a **transparent rule** (skill coverage for
  that role), not a learned model.
- Eye contact is a real measurement now (was always 0); if MediaPipe
  can't load, the interview continues with eye contact 0 and a note.

## Integration fix done during verification

The three tracks were built in parallel and one seam was missing:
the interview room never called `/api/interviews/save` and never
passed `meta` / `skill_gap` / `careers` to the report, so dashboard
history would have stayed empty and the report's skill-gap/career
sections hidden. Fixed in `Interview.jsx` `handleEndInterview`:
it now aggregates skills/careers across answers, computes the
overall score, saves the interview (best effort, 3-second cap, real
user id from the Supabase session when available), and passes
`meta` + `skill_gap` + `careers` in the report state.

Also fixed during verification: `InterviewSaveRequest.skill_gap`
was `dict = {}`, which rejected `null` with HTTP 422 — it is now
`Optional[dict] = None`.

## Verified 26 Nov 2026 (local, dummy credentials)

- `py_compile` passes on all backend files; `pip install -r
  requirements.txt` succeeds; app imports with all 11 `/api/` routes.
- Live `POST /api/interview/analyze-answer`: speech (WPM 23, 1 filler,
  fluency 78), NLP (skills Python/Flask/Django, relevance 52,
  similarity 20), visual (eye contact 82 → visual score 82),
  skills (coverage 20%), careers (Backend Developer 40%) — Groq
  evaluation 0 without a real key, as expected, with a clear note.
- Live `POST /api/interview/next-question` with score 85 → Hard
  follow-up question.
- Live `POST /api/analysis/skills`: 5 skills found, coverage 30%,
  Backend Developer suitability 60%.
- `POST /api/interviews/save` with `skill_gap: null` now returns a
  graceful HTTP-200 error against the dummy Supabase URL (not 422);
  with a mocked Supabase client the save returns success and writes
  both tables (tested by the backend track).
- Frontend `npm install && npm run build` succeeds; MediaPipe is
  code-split into its own `vision_bundle` chunk (153 kB).

## Still NOT verified / still needs you

- **Run the migration**: `backend/supabase_migrations/001_interviews.sql`
  in your Supabase SQL Editor (creates `interviews` +
  `interview_answers`). Until then, save/list return graceful errors.
- **Rotate keys** (from the must-fix pass) and fill in fresh `.env`
  files; confirm the `resumes` table + bucket exist.
- **Real Groq key**: adaptive questions + real evaluations need it.
- **Gemini model name** `gemini-3.6-flash`: still unverified.
- **Live browser test**: eye tracking + mic timing need a real
  browser with a camera and the MediaPipe CDN reachable; only the
  fallback paths were exercised by the build.

## Update 26 Nov 2026 — setup page fits one screen

`InterviewSetup.css` compacted so the whole setup page (header,
heading, all 8 domains, difficulty, session details, Start button)
fits in a single 1440x900 viewport with no scrolling — verified
with scrollHeight == innerHeight at both 1440x900 and 1366x768.
On screens shorter than 820px the footer line and intro paragraph
hide to keep it fitting. Also fixed a bug found while verifying:
`index.css` sets a global near-black h1/h2 colour, which made this
dark page's headings ("Configure your", "Choose your domain", …)
nearly invisible — the setup CSS now sets them white explicitly.

## Update 26 Nov 2026 — Job Recommendations + interview page sizes

- NEW: sidebar "Job Recommendations" item (Dashboard + the new page's
  own sidebar) linking to /jobs (protected route in App.jsx).
  New page `JobRecommendations.jsx` + `JobRecommendations.css`:
  shows the latest resume (file + ATS score) and latest interview,
  skill coverage for the selected domain, a domain picker (same 8
  domains as InterviewSetup), and up to 3 career cards per domain
  with suitability %, matched skills and skills to learn — all from
  the existing POST /api/analysis/skills endpoint (transparent
  skill-coverage rule, not an AI ranking). The latest interview's
  domain is pre-selected. Recommendations load immediately from the
  domain alone; the resume lookup is raced against a 4s timeout and
  the page refreshes once the resume arrives, so a slow Supabase
  never leaves the page empty. Verified live: Python resume ->
  Backend Developer 100%, Data Analyst 40%, Automation Engineer 40%;
  switching the domain chip to Java reloads Java roles.
  (Also wired the sidebar "Mock Interview" item to /interview-setup.)
- Interview page (Interview.css): main mic 58px/22px -> 84px/38px,
  camera mic button 34px -> 44px, transcript-title mic 11px -> 17px,
  mic labels enlarged, Previous/Next Question buttons 32px/8px ->
  48px/15px, question dots enlarged. Verified at 1440x900: mic is
  84px wide with 38px emoji, buttons 48px tall, page fits exactly
  (scrollHeight == innerHeight == 900).
- Fixed dark-text bug found while verifying the jobs page:
  `index.css`/Interview.css set a global dark body colour, so
  unstyled text on the dark Dashboard/Jobs pages rendered nearly
  invisible — `.brand-name`, `.upgrade-card h4` and
  `.sidebar-user strong` in Dashboard.css and
  `.jobs-context-card strong` in JobRecommendations.css now set
  white explicitly.

## Update 27 Nov 2026 — dark interview page + light/dark theme in Settings

- NEW: app-wide theme. `src/lib/theme.jsx` (ThemeProvider, useTheme,
  localStorage key `mockmate-theme`, default dark) sets
  `data-theme` on <html>; `src/theme.css` defines the palette
  variables (dark = the present MockMate look, light = white).
  `main.jsx` wraps the app in ThemeProvider.
- NEW: Settings page (/settings, protected, linked from the sidebar
  Settings item on Dashboard and Jobs): an Appearance section with
  Dark ("The present MockMate look") and Light ("Whole app in a
  white theme") option cards — switching applies everywhere at
  once and is remembered on the device — plus an Account section
  (name, email, Log out).
- Interview page is now dark by default like the other pages: a
  `html[data-theme="dark"]` override block in Interview.css
  restyles the header, details card, question card, transcript,
  mic area, typing area and bottom nav to the dark palette. The
  original light styling is kept as the light theme.
- The dark pages (Dashboard, InterviewSetup, JobRecommendations,
  InterviewCheck, InterviewReport) were converted to the theme
  variables for page backgrounds, card surfaces, text and borders,
  and the Dashboard's big dark surfaces (sidebar, hero, stat and
  glass cards, floating cards) got explicit light-theme overrides
  in Dashboard.css, as did the active nav item, the upgrade card
  and the Jobs skill chips / note. Accent gradients and white text
  on them are unchanged in both themes.
- Verified in the preview at 1440x900: theme starts dark, the
  Settings toggle switches to light (persisted in localStorage)
  and back; dashboard, setup, jobs, interview and settings all
  render readably in both themes.
