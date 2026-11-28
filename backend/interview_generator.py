import os

from dotenv import load_dotenv
from groq import Groq

from question_sets import (
    NUM_SETS,
    get_question_set,
)
from question_rotation import next_set_index

load_dotenv()


def _generic_questions(domain: str):
    """
    Last-resort templated questions, used only if the curated sets
    themselves are somehow unavailable. The old fallback_questions()
    used to return exactly this list for every interview, which is
    why questions repeated across interviews.
    """

    return [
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


def fallback_questions(domain: str, difficulty: str, set_index=None):
    """
    Curated question set for this domain / difficulty / set.

    Used when Groq is unavailable or returns too few questions.
    `set_index` defaults to 0; generate_interview_questions() passes
    the rotated set index it already resolved, so the fallback serves
    the same set Groq was asked to generate for.
    """

    try:
        questions, _focus = get_question_set(
            domain,
            difficulty,
            set_index if set_index is not None else 0,
        )

        return questions

    except Exception as error:
        print(
            "Curated question set unavailable, "
            "using generic questions:"
        )

        print(error)

        return _generic_questions(domain)


def generate_interview_questions(
    domain: str,
    difficulty: str,
    user_id=None,
    set_index=None,
):
    """
    Generate 10 HR + technical interview questions using Groq,
    steered onto one of the 3 curated question sets for this
    domain/difficulty so consecutive interviews do not repeat.

    Rotation: unless an explicit `set_index` is given,
    question_rotation.next_set_index() cycles 0 -> 1 -> 2 -> 0 ...
    per (user, domain, difficulty), persisted in Supabase when the
    003 migration has been applied, otherwise in memory.

    When Groq is available, the set's focus themes and three seed
    questions are included in the prompt and the model is told to
    write 10 FRESH questions on those themes (not to repeat the
    seeds verbatim), so Groq output differs between sets too.

    When Groq is unavailable (no key / error / too few questions),
    the curated set itself is returned directly.

    The backend still boots and serves without a Groq key: the
    GROQ_API_KEY check below returns the curated set, exactly as
    the old fallback did.
    """

    if set_index is None:
        set_index = next_set_index(
            domain,
            difficulty,
            user_id,
        )
    else:
        set_index = int(set_index) % NUM_SETS

    curated_questions, focus = get_question_set(
        domain,
        difficulty,
        set_index,
    )

    print(
        "Interview questions: "
        f"domain={domain} difficulty={difficulty} "
        f"question_set={set_index} focus={focus}"
    )

    api_key = os.getenv("GROQ_API_KEY")

    if not api_key:
        print(
            "Groq API key missing. "
            "Using curated question set."
        )

        return list(curated_questions)

    try:

        client = Groq(
            api_key=api_key
        )

        # Seed questions: the first three of the curated set, shown
        # to Groq as the style/topics to write about — explicitly
        # NOT to be repeated verbatim, so each set steers Groq onto
        # different ground.
        seed_lines = "\n".join(
            f"- {question}"
            for question in curated_questions[:3]
        )

        prompt = f"""
You are an AI technical interviewer.

Generate exactly 10 interview questions.

Interview domain:
{domain}

Difficulty:
{difficulty}

Question-set focus for this interview:
{focus}

Use these example questions only as inspiration for the topics
and style of this set. Do NOT repeat any of them verbatim - write
10 FRESH questions on the same themes:
{seed_lines}

Requirements:

- Include both HR and technical questions.
- Questions should be suitable for a college student.
- Questions should match the selected domain.
- Difficulty must match the requested level.
- Questions must stay on the focus themes above, and must be
  different from the example questions.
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
                "0123456789.-) *_"
            ).strip()

            # Skip section headers/labels the model sometimes emits
            # (e.g. "**HR – Introduction**", "### Technical") — they
            # are not questions. Also skip fragments too short to
            # be a question.
            if cleaned.startswith("#"):
                continue
            if (
                cleaned.startswith("**")
                and cleaned.endswith("**")
                and "?" not in cleaned
            ):
                continue
            if len(cleaned.split()) < 3:
                continue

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
            set_index=set_index,
        )

    except Exception as error:

        print(
            "Groq question generation failed:"
        )

        print(error)

        return fallback_questions(
            domain,
            difficulty,
            set_index=set_index,
        )
