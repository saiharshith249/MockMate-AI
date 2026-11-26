import os

from dotenv import load_dotenv
from groq import Groq

load_dotenv()


def fallback_questions(domain: str, difficulty: str):
    """
    Temporary development questions.
    Used if Groq is unavailable or returns invalid data.
    """

    questions = [
        f"Tell me about yourself and your experience with {domain}.",

        f"What are the most important concepts you know in {domain}?",

        f"Describe a project where you used {domain}.",

        f"What is a common challenge developers face when working with {domain}?",

        f"How would you debug a problem in a {domain} application?",

        f"Explain one important concept in {domain} to a beginner.",

        f"What best practices do you follow when developing with {domain}?",

        f"Describe a difficult technical problem you solved using {domain}.",

        f"If you joined a team working with {domain}, how would you contribute?",

        f"Why do you think {domain} is useful in modern software development?",
    ]

    return questions


def generate_interview_questions(
    domain: str,
    difficulty: str,
):
    """
    Generate 10 HR + technical interview questions using Groq.
    """

    api_key = os.getenv("GROQ_API_KEY")

    if not api_key:
        print(
            "Groq API key missing. "
            "Using development questions."
        )

        return fallback_questions(
            domain,
            difficulty,
        )

    try:

        client = Groq(
            api_key=api_key
        )

        prompt = f"""
You are an AI technical interviewer.

Generate exactly 10 interview questions.

Interview domain:
{domain}

Difficulty:
{difficulty}

Requirements:

- Include both HR and technical questions.
- Questions should be suitable for a college student.
- Questions should match the selected domain.
- Difficulty must match the requested level.
- Start with an introductory HR question.
- Include practical technical questions.
- Include scenario-based questions.
- End with a question about problem solving or real-world development.
- Do not provide answers.
- Return ONLY the questions.
- Number them from 1 to 10.
"""

        response = client.chat.completions.create(
            model="openai/gpt-oss-120b",
            messages=[
                {
                    "role": "user",
                    "content": prompt,
                }
            ],
            temperature=0.7,
            max_tokens=1000,
        )

        text = response.choices[0].message.content.strip()

        questions = []

        for line in text.splitlines():

            line = line.strip()

            if not line:
                continue

            cleaned = line.lstrip(
                "0123456789.-) "
            ).strip()

            if cleaned:
                questions.append(cleaned)

        if len(questions) >= 10:

            print(
                "Groq generated 10 interview questions successfully."
            )

            return questions[:10]

        print(
            "Groq returned fewer than 10 questions."
        )

        return fallback_questions(
            domain,
            difficulty,
        )

    except Exception as error:

        print(
            "Groq question generation failed:"
        )

        print(error)

        return fallback_questions(
            domain,
            difficulty,
        )