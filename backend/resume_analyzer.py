import os
import re

from dotenv import load_dotenv
from google import genai

load_dotenv()
USE_GEMINI = os.getenv("USE_GEMINI", "false").lower() == "true"

# ------------------------------------------------------------------
# What counts as a resume
# ------------------------------------------------------------------
# A resume is not just any text that happens to contain the word
# "skills". It has contact details AND section headings such as
# Skills / Experience / Education / Projects. A course handout or a
# random document can mention "skills" and "education" in passing,
# so plain substring matches are not enough: sections must appear
# as headings (a line that is basically just the section name),
# and contact info (email / phone / LinkedIn) must be present.
# ------------------------------------------------------------------

_SECTION_HEADINGS = {
    "skills": [
        r"^(technical\s+)?skills\s*:?\s*$",
        r"^core\s+skills\s*:?\s*$",
    ],
    "experience": [
        r"^(work\s+)?experience\s*:?\s*$",
        r"^employment(\s+history)?\s*:?\s*$",
        r"^internships?\s*:?\s*$",
        r"^professional\s+experience\s*:?\s*$",
    ],
    "education": [
        r"^education\s*:?\s*$",
        r"^academic\s+background\s*:?\s*$",
        r"^qualifications?\s*:?\s*$",
    ],
    "projects": [
        r"^projects?\s*:?\s*$",
        r"^personal\s+projects?\s*:?\s*$",
    ],
    "certifications": [
        r"^certifications?\s*:?\s*$",
        r"^certificates?\s*:?\s*$",
    ],
    "summary": [
        r"^(professional\s+)?summary\s*:?\s*$",
        r"^objective\s*:?\s*$",
        r"^profile\s*:?\s*$",
    ],
}

# Core sections: a real resume has at least two of these.
_CORE_SECTIONS = ("skills", "experience", "education", "projects")

_EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")
_PHONE_RE = re.compile(r"(\+?\d[\d\s().-]{8,}\d)")
_LINKEDIN_RE = re.compile(r"linkedin\.com", re.IGNORECASE)

_MIN_RESUME_CHARS = 150
_MIN_CORE_SECTIONS = 2

_TECH_KEYWORDS = [
    "react",
    "javascript",
    "python",
    "java",
    "node.js",
    "sql",
    "mongodb",
]


def _found_sections(resume_text: str) -> set:
    """Section names that appear as headings in the text."""
    found = set()
    for line in resume_text.splitlines():
        stripped = line.strip().lower()
        if not stripped:
            continue
        for section, patterns in _SECTION_HEADINGS.items():
            if section in found:
                continue
            if any(re.match(pattern, stripped) for pattern in patterns):
                found.add(section)
    return found


def _has_contact(resume_text: str) -> bool:
    return bool(
        _EMAIL_RE.search(resume_text)
        or _PHONE_RE.search(resume_text)
        or _LINKEDIN_RE.search(resume_text)
    )


def is_resume_like(resume_text: str):
    """
    Decide whether extracted text looks like a resume at all.

    Returns (True, "") when it does, otherwise (False, reason).
    A non-resume PDF must never receive a score — not even a low
    one — so callers should return an error instead of scoring.
    """
    text = (resume_text or "").strip()

    if len(text) < _MIN_RESUME_CHARS:
        return False, "too little readable text to be a resume"

    if not _has_contact(text):
        return False, "no contact details (email, phone or LinkedIn)"

    sections = _found_sections(text)
    core_found = [s for s in _CORE_SECTIONS if s in sections]
    if len(core_found) < _MIN_CORE_SECTIONS:
        return (
            False,
            "no resume sections found (Skills, Experience, "
            "Education or Projects)",
        )

    return True, ""


def fallback_resume_analysis(resume_text: str):
    """
    Keyword-based estimate used when Gemini is disabled or
    unavailable. This is NOT AI analysis - it only checks whether
    common resume sections are present. The score starts at 0 and
    points are earned per section found, so a document with no
    resume content scores 0 instead of a free 50. The output says
    explicitly that this is an estimate, and callers must show
    analysis_mode ("keyword_fallback") next to the score.
    Set USE_GEMINI=true with a real GEMINI_API_KEY for real AI
    analysis.
    """

    text = (resume_text or "")
    lower = text.lower()
    sections = _found_sections(text)
    has_contact = _has_contact(text)

    # Points are earned, never given for free. Max 90: a keyword
    # check cannot certify a perfect resume.
    score = 0
    if has_contact:
        score += 10
    if "skills" in sections:
        score += 15
    if "experience" in sections:
        score += 20
    if "projects" in sections:
        score += 15
    if "education" in sections:
        score += 15
    if "certifications" in sections:
        score += 5
    if any(keyword in lower for keyword in _TECH_KEYWORDS):
        score += 10

    score = max(0, min(score, 90))

    found_labels = {
        "skills": "technical skills section",
        "experience": "work / internship experience",
        "projects": "projects",
        "education": "education",
        "certifications": "certifications",
        "summary": "summary / objective",
    }
    missing_labels = {
        "skills": "a clear Skills section",
        "experience": "work or internship experience",
        "projects": "projects with technologies used",
        "education": "an Education section",
    }

    strengths = [
        f"- Resume includes {found_labels[s]}."
        for s in ("skills", "experience", "projects", "education",
                  "certifications", "summary")
        if s in sections
    ]
    if has_contact:
        strengths.insert(0, "- Contact details are present.")
    if not strengths:
        strengths = ["- No clear resume strengths detected."]

    weaknesses = [
        f"- Resume is missing {missing_labels[s]}."
        for s in ("experience", "projects", "skills", "education")
        if s not in sections
    ]
    weaknesses.append(
        "- Add measurable results (numbers, outcomes) to each role "
        "and project."
    )

    analysis = f"""ATS Score: {score}/100

Strengths:
{chr(10).join(strengths)}

Weaknesses:
{chr(10).join(weaknesses)}

Suggestions:
- Add the missing sections listed above, in the usual order: Summary, Skills, Experience, Projects, Education.
- Add measurable results to internship and project descriptions.
- Tailor technical skills to the specific job description.
- Use strong action verbs when describing project contributions.
- Keep formatting consistent and ATS-friendly.

Analysis mode:
Keyword-based estimate — not AI analysis. Gemini is disabled or
unavailable (USE_GEMINI=false, or no GEMINI_API_KEY). Set
USE_GEMINI=true with a real key for AI analysis.
"""

    return {
        "ats_score": score,
        "analysis": analysis,
        "analysis_mode": "keyword_fallback",
    }


def analyze_resume(resume_text: str):
    # A document that is not a resume gets no score at all.
    looks_like_resume, reason = is_resume_like(resume_text)
    if not looks_like_resume:
        raise ValueError(
            "This file doesn't look like a resume "
            f"({reason}). Please upload a resume PDF with "
            "contact details and sections like Skills, "
            "Experience, Education or Projects."
        )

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
            "analysis": analysis_text,
            "analysis_mode": "gemini",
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
