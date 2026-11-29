import os

from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, File, UploadFile, Form
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from answer_evaluator import evaluate_answer

from pdf_parser import extract_text_from_pdf
from resume_analyzer import analyze_resume
from interview_generator import generate_interview_questions
from supabase_client import supabase
from analysis_router import router as analysis_router
from interview_detail import router as interview_detail_router


# ============================================================
# LOAD ENVIRONMENT VARIABLES
# ============================================================

load_dotenv()


# ============================================================
# FASTAPI APPLICATION
# ============================================================

app = FastAPI(
    title="MockMate AI API",
    description="Backend API for MockMate AI",
    version="1.0.0"
)


# ============================================================
# CORS
# ============================================================

# CORS origins come from FRONTEND_ORIGINS (comma-separated) in .env,
# so a deployed frontend can be allowed without editing code.
# Default is local Vite dev ports only. When you deploy, set e.g.
# FRONTEND_ORIGINS=http://localhost:5177,https://your-app.vercel.app
_default_origins = (
    "http://localhost:5173,http://127.0.0.1:5173,"
    "http://localhost:5177,http://127.0.0.1:5177"
)
allow_origins = [
    origin.strip()
    for origin in os.getenv("FRONTEND_ORIGINS", _default_origins).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================================
# ANALYSIS ROUTER (Interview IQ architecture)
# Multi-modal analysis, adaptive questions, interview persistence.
# ============================================================

app.include_router(analysis_router)

# Single-interview detail (GET /api/interviews/{id}) for the
# Performance page's "View report". Registered after the list
# endpoint so /api/interviews still resolves to the list.
app.include_router(interview_detail_router)


# ============================================================
# ROOT
# ============================================================

@app.get("/")
def root():

    return {
        "message": "MockMate AI Backend is running"
    }


# ============================================================
# HEALTH CHECK
# ============================================================

@app.get("/api/health")
def health_check():

    return {
        "status": "ok",
        "project": "MockMate AI"
    }


# ============================================================
# GEMINI TEST
# ============================================================

@app.get("/api/test-gemini")
def test_gemini():

    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:

        return {
            "status": "error",
            "message": "GEMINI_API_KEY is missing"
        }

    try:

        client = genai.Client(
            api_key=api_key
        )

        interaction = client.interactions.create(
            model="gemini-3.6-flash",
            input=(
                "Reply with exactly: "
                "Gemini API is connected to FastAPI"
            )
        )

        return {
            "status": "success",
            "message": interaction.output_text
        }

    except Exception as error:

        return {
            "status": "error",
            "message": str(error)
        }


# ============================================================
# RESUME TEXT EXTRACTION
# ============================================================

@app.post("/api/resume/extract")
async def extract_resume(
    file: UploadFile = File(...)
):

    try:

        # Check file type
        if file.content_type != "application/pdf":

            return {
                "status": "error",
                "message": "Only PDF files are supported."
            }

        # Read PDF
        file_bytes = await file.read()

        # Extract text
        extracted_text = extract_text_from_pdf(
            file_bytes
        )

        if not extracted_text:

            return {
                "status": "error",
                "message": (
                    "Could not extract text from the PDF."
                )
            }

        return {
            "status": "success",
            "file_name": file.filename,
            "text": extracted_text
        }

    except Exception as error:

        return {
            "status": "error",
            "message": str(error)
        }


# ============================================================
# RESUME ANALYSIS
# ============================================================

@app.post("/api/resume/analyze")
async def analyze_resume_endpoint(
    resume_id: str = Form(...),
    file: UploadFile = File(...)
):

    try:

        print("Resume analysis started for:", file.filename)

        # ----------------------------------------------------
        # Validate file
        # ----------------------------------------------------

        if file.content_type != "application/pdf":

            return {
                "status": "error",
                "message": (
                    "Only PDF files are supported."
                )
            }

        # ----------------------------------------------------
        # Read PDF
        # ----------------------------------------------------

        file_bytes = await file.read()

        # ----------------------------------------------------
        # Extract text
        # ----------------------------------------------------

        extracted_text = extract_text_from_pdf(
            file_bytes
        )

        if not extracted_text:

            return {
                "status": "error",
                "message": (
                    "Could not extract text from the PDF."
                )
            }

        print("Extracted text length:", len(extracted_text))
        # ----------------------------------------------------
        # Analyze resume
        # ----------------------------------------------------

        analysis_result = analyze_resume(
            extracted_text
        )

        ats_score = analysis_result["ats_score"]

        if ats_score is None:
            raise ValueError("Resume analyzer returned no ATS score.")

        analysis = analysis_result["analysis"]

        print(
            "ATS Score:",
            ats_score
        )

        # ----------------------------------------------------
        # Update Supabase
        # ----------------------------------------------------

        update_data = {
            "extracted_text": extracted_text,
            "ats_score": ats_score,
            "ai_suggestions": analysis,
            "analysis_status": "completed"
        }

        print(
            "Updating Supabase..."
        )

        result = (
            supabase
            .table("resumes")
            .update(update_data)
            .eq("id", resume_id)
            .select(
                "id, file_name, ats_score, analysis_status"
            )
            .execute()
        )

        # ----------------------------------------------------
        # Verify database update
        # ----------------------------------------------------

        if not result.data:

            return {
                "status": "error",
                "message": (
                    "Resume ID was not found "
                    "or database update affected 0 rows."
                ),
                "resume_id": resume_id
            }

        print(
            "DATABASE UPDATE SUCCESSFUL"
        )

        print(
            "===================================="
        )

        return {
            "status": "success",
            "resume_id": resume_id,
            "file_name": file.filename,
            "ats_score": ats_score,
            "analysis": analysis,
            "analysis_mode": analysis_result.get(
                "analysis_mode", "keyword_fallback"
            ),
            "database_updated": True
        }

    except Exception as error:

        print(
            "===================================="
        )

        print(
            "RESUME ANALYSIS ERROR:"
        )

        print(error)

        print(
            "===================================="
        )

        return {
            "status": "error",
            "message": str(error)
        }


# ============================================================
# INTERVIEW QUESTION GENERATION
# ============================================================

@app.post("/api/interview/questions")
async def generate_questions(
    domain: str = Form(...),
    difficulty: str = Form(...),
    # Optional: the caller's Supabase auth user id. When supplied,
    # question-set rotation is per-user; when omitted (the current
    # frontend sends only domain/difficulty) rotation falls back to
    # a shared "anonymous" key, which still cycles the sets across
    # interviews. Optional: explicit set index 0-2, for testing or a
    # future frontend control; when omitted the backend rotates.
    user_id: Optional[str] = Form(None),
    set_index: Optional[int] = Form(None),
):

    try:

        print("Generating interview questions:", domain, difficulty)

        # ----------------------------------------------------
        # Generate questions
        # ----------------------------------------------------

        questions = generate_interview_questions(
            domain=domain,
            difficulty=difficulty,
            user_id=user_id,
            set_index=set_index,
        )

        print("Questions generated:", len(questions))

        return {
            "status": "success",
            "domain": domain,
            "difficulty": difficulty,
            "questions": questions
        }

    except Exception as error:

        print(
            "===================================="
        )

        print(
            "INTERVIEW QUESTION ERROR:"
        )

        print(error)

        print(
            "===================================="
        )

        return {
            "status": "error",
            "message": str(error)
        }
# ============================================================
# INTERVIEW ANSWER EVALUATION
# ============================================================
@app.post("/api/interview/evaluate")
async def evaluate_interview_answer(
    question: str = Form(...),
    answer: str = Form(...),
    domain: str = Form(...),
    eye_contact: float = Form(0),
):
    try:
        print("Evaluating interview answer for domain:", domain)

        if not answer.strip():
            return {
                "status": "error",
                "message": "Answer cannot be empty."
            }

        result = evaluate_answer(
            question=question,
            answer=answer,
            domain=domain,
            eye_contact=eye_contact,
        )

        print("Evaluation completed, overall score:", result.get("overall_score"))

        return {
            "status": "success",
            "evaluation": result
        }

    except Exception as error:
        print("====================================")
        print("ANSWER EVALUATION ERROR:")
        print(error)
        print("====================================")

        return {
            "status": "error",
            "message": str(error)
        }