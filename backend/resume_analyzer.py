import os
import re

from dotenv import load_dotenv
from google import genai

load_dotenv()
USE_GEMINI = os.getenv("USE_GEMINI", "false").lower() == "true"


def fallback_resume_analysis(resume_text: str):
    """
    Keyword-based estimate used when Gemini is disabled or
    unavailable. This is NOT AI analysis - it only counts whether
    common resume sections / keywords are present. The output
    says so explicitly, so the score is never presented as an
    AI ATS score. Set USE_GEMINI=true with a real GEMINI_API_KEY
    for real AI analysis.
    """

    text = resume_text.lower()

    score = 50

    # Basic ATS checks
    if "technical skills" in text or "skills" in text:
        score += 8

    if "experience" in text or "intern" in text:
        score += 8

    if "projects" in text:
        score += 8

    if "education" in text:
        score += 6

    if "certifications" in text:
        score += 5

    if any(keyword in text for keyword in [
        "react",
        "javascript",
        "python",
        "java",
        "node.js",
        "sql",
        "mongodb"
    ]):
        score += 5

    score = max(0, min(score, 100))

    analysis = f"""ATS Score: {score}/100

Strengths:
- Resume contains technical skills relevant to software development.
- Resume includes practical experience or internship experience.
- Resume includes projects demonstrating technical work.

Weaknesses:
- Some resume sections could be optimized with stronger measurable achievements.
- Technical skills could be organized more clearly around the target job.
- Project descriptions could include more specific technologies and results.

Suggestions:
- Add measurable results to internship and project descriptions.
- Tailor technical skills to the specific job description.
- Use strong action verbs when describing project contributions.
- Keep formatting consistent and ATS-friendly.
- Add relevant keywords from the target job description.

Analysis mode:
Keyword-based estimate — not AI analysis. Gemini is disabled or
unavailable (USE_GEMINI=false, or no GEMINI_API_KEY). Set
USE_GEMINI=true with a real key for AI analysis.
"""

    return {
        "ats_score": score,
        "analysis": analysis
    }


def analyze_resume(resume_text: str):

    if not USE_GEMINI:
        print("Gemini disabled for development. Using fallback analyzer.")
        return fallback_resume_analysis(resume_text)

    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        print("Gemini API key missing. Using fallback analyzer.")
        return fallback_resume_analysis(resume_text)

    client = genai.Client(api_key=api_key)

    prompt = f"""
You are an ATS resume analyzer.

Analyze the following resume.

Give the result in this exact structure:

ATS Score: <score out of 100>

Strengths:
- <strength 1>
- <strength 2>
- <strength 3>

Weaknesses:
- <weakness 1>
- <weakness 2>
- <weakness 3>

Suggestions:
- <suggestion 1>
- <suggestion 2>
- <suggestion 3>

Resume:
{resume_text}
"""

    try:

        interaction = client.interactions.create(
            model="gemini-3.6-flash",
            input=prompt
        )

        analysis_text = interaction.output_text

        score_match = re.search(
            r"ATS Score:\s*(\d+)\s*/\s*100",
            analysis_text,
            re.IGNORECASE
        )

        if not score_match:
            print(
                "Gemini reply had no parsable ATS Score. "
                "Using keyword-based fallback instead of a null score."
            )
            return fallback_resume_analysis(resume_text)

        ats_score = max(0, min(int(score_match.group(1)), 100))

        return {
            "ats_score": ats_score,
            "analysis": analysis_text
        }

    except Exception as error:

        error_message = str(error)

        if (
            "429" in error_message
            or "rate limit" in error_message.lower()
            or "quota" in error_message.lower()
        ):
            print("Gemini quota reached. Using development fallback.")

            return fallback_resume_analysis(resume_text)

        raise RuntimeError(
            f"Gemini analysis failed: {error_message}"
        )