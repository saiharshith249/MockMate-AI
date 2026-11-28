"""
Analysis API router — Interview IQ System Architecture, backend side.

Wires the analysis package into FastAPI. Included from main.py
with app.include_router(router) — no other main.py change.

Endpoints (frontend contract):
    POST /api/interview/analyze-answer   full multi-modal analysis
    POST /api/interview/next-question    adaptive follow-up question
    POST /api/analysis/skills           skills + careers from text
    POST /api/interviews/save            persist an interview
    GET  /api/interviews                 list saved interviews

Error style matches the rest of main.py: HTTP 200 with
{"status": "error", "message": ...} — no raised HTTPExceptions.
"""

import os
from typing import Any, Optional

from fastapi import APIRouter, Form
from pydantic import BaseModel

from answer_evaluator import evaluate_answer
from analysis.nlp_analysis import analyze_text, extract_skills
from analysis.preprocessing import clean_text
from analysis.skill_gap import analyze_skill_gap
from analysis.career_recommendation import recommend_careers
from analysis.speech_analysis import analyze_speech
from analysis.visual_analysis import analyze_visual
from analysis.skill_taxonomy import normalize_domain

router = APIRouter()

_GROQ_MODEL = "openai/gpt-oss-120b"
_EVALUATION_FAILED_MARKERS = (
    "Groq API key is missing",
    "could not be completed",
)


# ============================================================
# Request bodies (JSON endpoints)
# ============================================================

class SkillsRequest(BaseModel):
    resume_text: str = ""
    domain: str = "general"


class InterviewSaveRequest(BaseModel):
    user_id: Optional[str] = None
    domain: str = "general"
    difficulty: str = "Medium"
    overall_score: float = 0
    evaluations: list = []
    answers: list = []
    # Nullable: the interview room sends null when no skills were
    # found in any answer (a plain `dict = {}` rejects null with 422).
    skill_gap: Optional[dict] = None
    careers: list = []


# ============================================================
# Helpers
# ============================================================

def _empty_evaluation(eye_contact: float = 0) -> dict:
    """All-zero evaluation, used when Groq evaluation fails."""
    return {
        "technical_correctness": 0,
        "relevance": 0,
        "completeness": 0,
        "communication": 0,
        "overall_score": 0,
        "eye_contact": round(eye_contact),
        "suggestion": "AI evaluation could not be completed.",
    }


def _groq_followup_question(
    domain: str,
    difficulty: str,
    previous_question: str,
    previous_answer: str,
) -> Optional[str]:
    """
    One adaptive follow-up question from Groq. Returns None when
    Groq is unavailable (no key / any error) — the caller then
    falls back to a templated question. Never raises.
    """
    try:
        from groq import Groq

        api_key = os.getenv("GROQ_API_KEY")
        if not api_key:
            return None

        client = Groq(api_key=api_key)

        prompt = (
            "You are an AI technical interviewer.\n\n"
            f"Interview domain: {domain}\n"
            f"Target difficulty: {difficulty}\n\n"
            f"Previous question: {previous_question}\n"
            f"Previous answer: {previous_answer}\n\n"
            "Ask exactly ONE follow-up interview question that builds "
            "on the previous question and answer, at the target "
            "difficulty. Return only the question, no numbering, "
            "no explanation."
        )

        response = client.chat.completions.create(
            model=_GROQ_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.7,
            max_tokens=200,
        )

        question = response.choices[0].message.content.strip()
        question = question.lstrip("0123456789.-) ").strip()

        return question or None

    except Exception as error:
        print("Groq follow-up question failed:", error)
        return None


def _templated_followup(
    domain: str,
    difficulty: str,
    previous_question: str,
) -> str:
    """Templated follow-up used when Groq is unavailable."""
    from analysis.preprocessing import tokenize

    domain_key = normalize_domain(domain)
    topic_words = tokenize(previous_question or "")
    topic = topic_words[0] if topic_words else domain_key

    if difficulty == "Hard":
        return (
            f"Going deeper on {topic}: how would you design or "
            f"optimise a real-world solution using {topic}, and "
            "what trade-offs would you consider?"
        )
    if difficulty == "Easy":
        return (
            f"Let's break {topic} down simply: in your own words, "
            f"what is {topic} and why is it used?"
        )
    return (
        f"Let's stay on {topic}: can you explain {topic} with a "
        "concrete example from a project or practical situation?"
    )


def _step_difficulty(difficulty: str, direction: str) -> str:
    """Step a difficulty up / down / keep it. Normalised titles."""
    order = ["Easy", "Medium", "Hard"]
    current = (difficulty or "Medium").strip().title()
    if current not in order:
        current = "Medium"

    index = order.index(current)
    if direction == "harder":
        index = min(len(order) - 1, index + 1)
    elif direction == "easier":
        index = max(0, index - 1)

    return order[index]


# ============================================================
# POST /api/interview/analyze-answer
# Full multi-modal analysis for one answered question.
# ============================================================

@router.post("/api/interview/analyze-answer")
async def analyze_answer_endpoint(
    question: str = Form(...),
    answer: str = Form(...),
    domain: str = Form("general"),
    eye_contact: float = Form(0),
    answer_seconds: float = Form(0),
    face_visible: bool = Form(True),
    gaze_stability: Optional[float] = Form(None),
):
    try:
        domain_key = normalize_domain(domain)
        clean_answer = clean_text(answer)

        # --- Groq AI evaluation (existing module) ---
        evaluation_note = None
        try:
            evaluation = evaluate_answer(
                question=question,
                answer=clean_answer,
                domain=domain_key,
                eye_contact=eye_contact,
            )
        except Exception as error:
            print("Answer evaluation failed:", error)
            evaluation = _empty_evaluation(eye_contact)

        if not isinstance(evaluation, dict):
            evaluation = _empty_evaluation(eye_contact)

        evaluation.setdefault("overall_score", 0)
        suggestion = str(evaluation.get("suggestion", ""))
        if any(marker in suggestion for marker in _EVALUATION_FAILED_MARKERS):
            evaluation_note = (
                "AI evaluation was unavailable (Groq), so the "
                "evaluation scores are 0. Speech, NLP, skill-gap "
                "and career results below were still computed."
            )

        # --- Multi-modal analysis layer (rule-based) ---
        speech = analyze_speech(clean_answer, answer_seconds)
        nlp = analyze_text(question, clean_answer, domain_key)
        visual = analyze_visual(
            eye_contact=eye_contact,
            face_visible=face_visible,
            gaze_stability=gaze_stability,
        )

        # --- AI analysis engine (rule-based) ---
        skills = analyze_skill_gap(nlp["skills_found"], domain_key)
        careers = recommend_careers(nlp["skills_found"], domain_key)

        response = {
            "status": "success",
            "evaluation": evaluation,
            "speech": {
                "words_per_minute": speech["words_per_minute"],
                "filler_count": speech["filler_count"],
                "fluency_score": speech["fluency_score"],
                "hesitation_note": speech["hesitation_note"],
            },
            "nlp": {
                "skills_found": nlp["skills_found"],
                "relevance_score": nlp["relevance_score"],
                "similarity_score": nlp["similarity_score"],
                "sentiment": nlp["sentiment"],
            },
            "visual": {
                "eye_contact": visual["eye_contact"],
                "visual_score": visual["visual_score"],
                "note": visual["note"],
            },
            "skills": {
                "found": skills["found"],
                "missing": skills["missing"],
                "coverage_pct": skills["coverage_pct"],
            },
            "careers": careers,
        }

        if evaluation_note:
            response["note"] = evaluation_note

        return response

    except Exception as error:
        print("ANALYZE ANSWER ERROR:", error)

        return {
            "status": "error",
            "message": str(error),
        }


# ============================================================
# POST /api/interview/next-question
# Adaptive follow-up based on the previous answer's score.
# ============================================================

@router.post("/api/interview/next-question")
async def next_question_endpoint(
    domain: str = Form("general"),
    difficulty: str = Form("Medium"),
    previous_score: float = Form(0),
    previous_question: str = Form(""),
    previous_answer: str = Form(""),
):
    try:
        if previous_score >= 70:
            direction = "harder"
        elif previous_score >= 40:
            direction = "same"
        else:
            direction = "easier"

        target_difficulty = _step_difficulty(difficulty, direction)

        question = _groq_followup_question(
            domain=domain,
            difficulty=target_difficulty,
            previous_question=previous_question,
            previous_answer=previous_answer,
        )

        if not question:
            question = _templated_followup(
                domain=domain,
                difficulty=target_difficulty,
                previous_question=previous_question,
            )

        return {
            "status": "success",
            "question": question,
            "difficulty": target_difficulty,
        }

    except Exception as error:
        print("NEXT QUESTION ERROR:", error)

        return {
            "status": "error",
            "message": str(error),
        }


# ============================================================
# POST /api/analysis/skills
# Skills + skill gap + careers from resume / free text.
# ============================================================

@router.post("/api/analysis/skills")
async def analyze_skills_endpoint(payload: SkillsRequest):
    try:
        domain_key = normalize_domain(payload.domain)
        found = extract_skills(payload.resume_text or "")
        skills = analyze_skill_gap(found, domain_key)
        careers = recommend_careers(found, domain_key)

        return {
            "skills_found": skills["found"],
            "missing": skills["missing"],
            "coverage_pct": skills["coverage_pct"],
            "careers": careers,
        }

    except Exception as error:
        print("SKILLS ANALYSIS ERROR:", error)

        return {
            "status": "error",
            "message": str(error),
        }


# ============================================================
# POST /api/interviews/save
# Persist one finished interview (+ per-answer rows).
# ============================================================

@router.post("/api/interviews/save")
async def save_interview_endpoint(payload: InterviewSaveRequest):
    try:
        from supabase_client import supabase

        interview_row = {
            "user_id": payload.user_id,
            "domain": normalize_domain(payload.domain),
            "difficulty": payload.difficulty,
            "overall_score": payload.overall_score,
            "evaluations": payload.evaluations,
            "answers": payload.answers,
            # The live interviews.skill_gap column is NOT NULL, and the
            # interview room sends null when no skills were found in any
            # answer — coerce it to {} so the save never fails on that.
            "skill_gap": payload.skill_gap or {},
            "careers": payload.careers,
        }

        # NOTE: insert() has no .select() in supabase-py 2.x —
        # execute() already returns the inserted row (with id).
        result = (
            supabase
            .table("interviews")
            .insert(interview_row)
            .execute()
        )

        if not result.data:
            return {
                "status": "error",
                "message": "Interview could not be saved (no row returned).",
            }

        interview_id = result.data[0].get("id")

        # Per-answer rows, best effort: the interview_answers
        # table may not exist yet (see supabase_migrations).
        # A failure here must not fail the whole save.
        try:
            answer_rows = []
            for index, answer in enumerate(payload.answers or []):
                if isinstance(answer, dict):
                    answer_rows.append({
                        "interview_id": interview_id,
                        "question_index": index,
                        "question": answer.get("question", ""),
                        "answer": answer.get("answer", ""),
                        "evaluation": answer.get("evaluation", {}),
                    })

            if answer_rows:
                supabase.table("interview_answers").insert(answer_rows).execute()
        except Exception as error:
            print("interview_answers insert skipped:", error)

        return {
            "status": "success",
            "interview_id": interview_id,
        }

    except Exception as error:
        print("SAVE INTERVIEW ERROR:", error)

        return {
            "status": "error",
            "message": str(error),
        }


# ============================================================
# GET /api/interviews
# Newest saved interviews first, limit 20. Optional user filter.
# ============================================================

@router.get("/api/interviews")
async def list_interviews_endpoint(user_id: Optional[str] = None):
    try:
        from supabase_client import supabase

        query = (
            supabase
            .table("interviews")
            .select("id, domain, difficulty, overall_score, created_at")
            .order("created_at", desc=True)
            .limit(20)
        )

        if user_id:
            query = query.eq("user_id", user_id)

        result = query.execute()

        return {
            "status": "success",
            "interviews": result.data or [],
        }

    except Exception as error:
        print("LIST INTERVIEWS ERROR:", error)

        return {
            "status": "error",
            "message": str(error),
        }
