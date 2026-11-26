# MockMate AI — Analysis Engine (backend)

Implements the Interview IQ System Architecture on the backend:

```
Candidate answer / resume
  -> Data Collection & Preprocessing   (analysis/preprocessing.py)
  -> Multi-Modal Analysis Layer
       Speech Analysis                 (analysis/speech_analysis.py)
       Text / NLP Analysis             (analysis/nlp_analysis.py)
       Visual Analysis (backend side)  (analysis/visual_analysis.py)
  -> AI Analysis Engine
       Skill Extraction                (analysis/nlp_analysis.py + skill_taxonomy.py)
       Skill-Gap Detection             (analysis/skill_gap.py)
       Career Recommendation Engine    (analysis/career_recommendation.py)
  -> Endpoints                          (analysis_router.py)
  -> Persistence                        (supabase_migrations/001_interviews.sql)
```

Stdlib only — no new pip dependencies were added.

## Modules

| File | What it does | Honest label |
|---|---|---|
| `preprocessing.py` | Cleans/normalises resume + answer text; tokenises; extracts frequent keywords | Rule-based |
| `speech_analysis.py` | Words-per-minute from answer time, filler-word count (um/uh/er…), repeated-word count, fluency score 0–100 | Rule-based, transcript + duration only — no audio, pitch, tone or emotion |
| `nlp_analysis.py` | Skill extraction from text, TF-IDF cosine similarity between question and answer, keyword overlap, relevance score, sentiment cue-word counts | **TF-IDF cosine, not BERT.** `embed_text()` is a deliberate `NotImplementedError` seam — see below |
| `skill_taxonomy.py` | Canonical skills + aliases, required skills per domain (Python, JavaScript, Java, React, Data Science, Web Development, General — 6–10 each), 3 career roles per domain | Hand-written taxonomy |
| `skill_gap.py` | Compares extracted skills vs required skills for the domain → found / missing / coverage % | Rule-based |
| `career_recommendation.py` | Per role: suitability = % of that role's required skills shown; missing skills listed | Rule-based |
| `visual_analysis.py` | Turns frontend eye-contact / face-visible / gaze-stability numbers into a visual score + note | **No CNN.** Backend never sees video; if no measurement arrives the score is 0 and the note says so |

The only AI call in this flow is the existing Groq answer
evaluation (`answer_evaluator.py`, model `openai/gpt-oss-120b`).
If Groq fails, `analyze-answer` still returns the speech / NLP /
skill-gap / career results with an all-0 evaluation and a `note`.

## BERT — not here yet, by design

`nlp_analysis.py` has `embed_text()` (raises `NotImplementedError`)
and `SemanticSimilarity` (method `"tf-idf-cosine"`). To use BERT:

1. Add a sentence-embedding model and implement `embed_text()`
   to return a float vector.
2. Change `SemanticSimilarity.similarity()` to cosine similarity
   over embeddings.
3. Update this README and the `similarity_method` value.

Until then, nothing in the code or API claims BERT, and the
`similarity_method` field in responses says `"tf-idf-cosine"`.

## Endpoints (`analysis_router.py`, included from `main.py`)

### POST /api/interview/analyze-answer (multipart Form)

Form: `question`, `answer`, `domain`, `eye_contact` (float, default 0),
`answer_seconds` (float, default 0), `face_visible` (bool, default true),
`gaze_stability` (float, optional).

Returns `{"status":"success","evaluation":{…4 categories + overall_score…},
"speech":{words_per_minute, filler_count, fluency_score, hesitation_note},
"nlp":{skills_found[], relevance_score 0-100, similarity_score 0-100, sentiment},
"visual":{eye_contact, visual_score, note},
"skills":{found[], missing[], coverage_pct},
"careers":[{role, suitability, missing_skills[]}]}`.
On Groq failure the same shape returns with an all-0 evaluation
plus a top-level `"note"`. Never crashes.

### POST /api/interview/next-question (multipart Form)

Form: `domain`, `difficulty`, `previous_score` (float),
`previous_question`, `previous_answer`.

Adaptive: score ≥ 70 → one step harder, 40–69 → same level,
< 40 → one step easier. Asks Groq for one follow-up question;
falls back to a templated follow-up on the previous question's
topic when Groq is unavailable. Returns
`{"status":"success","question": str, "difficulty": str}`.

### POST /api/analysis/skills (JSON)

Body: `{"resume_text": str, "domain": str}`.
Returns `{"skills_found": [], "missing": [], "coverage_pct": 0,
"careers": [{role, suitability, missing_skills[]}]}`.

### POST /api/interviews/save (JSON)

Body: `{"user_id": str|null, "domain", "difficulty",
"overall_score", "evaluations": [], "answers": [],
"skill_gap": {}, "careers": []}`.
Inserts one row into Supabase table `interviews` and, best effort,
one row per answer into `interview_answers` (a missing
`interview_answers` table does not fail the save).
Returns `{"status":"success","interview_id": id}` or
`{"status":"error","message": ...}` (HTTP 200 style, like main.py).

### GET /api/interviews?user_id= (optional)

Returns `{"status":"success","interviews":[{id, domain, difficulty,
overall_score, created_at}]}`, newest first, limit 20.

## Database

Run `supabase_migrations/001_interviews.sql` once in Supabase
(table `interviews` + `interview_answers`, jsonb columns,
`created_at timestamptz default now()`). `user_id` is nullable
until auth is wired; add Row Level Security policies then.
