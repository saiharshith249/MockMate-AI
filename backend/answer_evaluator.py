import os
import json

from dotenv import load_dotenv
from groq import Groq

load_dotenv()


def evaluate_answer(
    question: str,
    answer: str,
    domain: str,
    eye_contact: float = 0,
):
    """
    Evaluate one interview answer using Groq AI.
    """

    api_key = os.getenv("GROQ_API_KEY")

    if not api_key:
        print("Groq API key is missing.")

        return {
            "technical_correctness": 0,
            "relevance": 0,
            "completeness": 0,
            "communication": 0,
            "overall_score": 0,
            "eye_contact": round(eye_contact),
            "suggestion": "Groq API key is missing.",
        }

    if not answer or not answer.strip():
        return {
            "technical_correctness": 0,
            "relevance": 0,
            "completeness": 0,
            "communication": 0,
            "overall_score": 0,
            "eye_contact": round(eye_contact),
            "suggestion": (
                "You did not provide an answer. "
                "Try to answer the question directly "
                "and include a relevant example."
            ),
        }

    client = Groq(
        api_key=api_key
    )

    prompt = f"""
You are an experienced technical and HR interview evaluator.

Evaluate the student's answer fairly and realistically.

Interview domain:
{domain}

Interview question:
{question}

Student answer:
{answer}

Approximate eye-contact percentage:
{eye_contact}%

Evaluate the student's answer using these four categories:

1. Technical correctness
2. Relevance
3. Completeness
4. Communication

Give each category a score from 0 to 10.

Important scoring rules:

- Evaluate ONLY the student's actual answer.
- Do not give points simply because the student selected the correct domain.
- If the student says "I don't know", "I don't know anything",
  "I don't know the answer", or provides no meaningful information,
  give very low scores.
- Do not use a default score.
- A technically correct and detailed answer should receive a
  substantially higher score than an answer that does not address
  the question.
- Technical correctness measures factual and technical accuracy.
- Relevance measures whether the answer addresses the question.
- Completeness measures whether important parts of the answer are covered.
- Communication measures clarity, structure, and explanation quality.
- Eye contact is only an approximate behavioral metric.
- Do not infer confidence, emotion, intelligence, personality,
  mental state, or competence from eye contact.
- Give one short and practical improvement suggestion.

Calculate overall_score from 0 to 100 based on the four answer-quality
categories.

Return ONLY valid JSON using exactly this structure:

{{
  "technical_correctness": 0,
  "relevance": 0,
  "completeness": 0,
  "communication": 0,
  "overall_score": 0,
  "eye_contact": 0,
  "suggestion": "..."
}}

Do not return markdown.
Do not return explanations outside the JSON.
"""

    try:

        print("Sending answer evaluation request to Groq...")

        response = client.chat.completions.create(
            model="openai/gpt-oss-120b",
            messages=[
                {
                    "role": "user",
                    "content": prompt,
                }
            ],
            temperature=0.2,
            max_tokens=500,
        )

        text = response.choices[0].message.content.strip()

        print("Groq evaluation response received.")

        if text.startswith("```"):
            text = text.replace("```json", "")
            text = text.replace("```", "")
            text = text.strip()

        result = json.loads(text)

        result.setdefault(
            "technical_correctness",
            0
        )

        result.setdefault(
            "relevance",
            0
        )

        result.setdefault(
            "completeness",
            0
        )

        result.setdefault(
            "communication",
            0
        )

        result.setdefault(
            "overall_score",
            0
        )

        result["eye_contact"] = round(
            eye_contact
        )

        result.setdefault(
            "suggestion",
            "Try to provide a clearer and more complete answer."
        )

        print("Groq evaluation succeeded.")

        return result

    except Exception as error:

        print("====================================")
        print("GROQ ANSWER EVALUATION ERROR")
        print("Error type:", type(error).__name__)
        print("Error:", str(error))
        print("====================================")

        return {
            "technical_correctness": 0,
            "relevance": 0,
            "completeness": 0,
            "communication": 0,
            "overall_score": 0,
            "eye_contact": round(eye_contact),
            "suggestion": (
                "AI evaluation could not be completed. "
                "Please try again."
            ),
        }