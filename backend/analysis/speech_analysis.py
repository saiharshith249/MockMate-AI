"""
Speech Analysis (Multi-Modal Analysis Layer).

Rule-based analysis of a spoken answer, from the transcript text
and the time the candidate spent answering (sent by the frontend).

Measured, not inferred:
- speaking rate: words per minute = words / answer time
- pauses / hesitation: filler words (um, uh, er, erm, hmm, ah)
  and immediately repeated words ("the the", "I I")
- fluency score 0-100: starts at 100, loses points for fillers,
  repeated words, and a speaking rate far outside the typical
  110-170 words-per-minute conversational band

What this is NOT: it does not measure pitch, tone, volume or
emotion, and it does not listen to audio — the frontend only sends
the transcript and the duration. There is no speech model here.
"""

import re

from analysis.preprocessing import tokenize, word_count

FILLER_WORDS = {"um", "uh", "er", "erm", "hmm", "ah", "umm", "uhh"}

# Typical conversational speaking rate (words per minute).
WPM_LOW = 110
WPM_HIGH = 170


def analyze_speech(answer: str, answer_seconds: float = 0) -> dict:
    """
    Analyse one spoken answer.

    answer_seconds: seconds the candidate spent on this answer
    (0 or missing means the frontend did not time it — wpm is
    then None and fluency is scored on fillers/repeats only).
    """
    text = (answer or "").strip()
    words = word_count(text)

    tokens = tokenize(text, keep_stopwords=True)

    filler_count = sum(1 for token in tokens if token in FILLER_WORDS)

    repeated_count = 0
    for previous, current in zip(tokens, tokens[1:]):
        if previous == current:
            repeated_count += 1

    seconds = float(answer_seconds or 0)
    words_per_minute = None
    if seconds > 0 and words > 0:
        words_per_minute = round(words / (seconds / 60.0))

    # ---- fluency score 0-100 ----
    if words == 0:
        fluency_score = 0
        hesitation_note = "No speech detected for this answer."
    else:
        fluency_score = 100
        fluency_score -= min(30, filler_count * 5)
        fluency_score -= min(20, repeated_count * 4)

        if words_per_minute is not None:
            if words_per_minute < WPM_LOW:
                # Too slow: up to 20 points off.
                fluency_score -= min(20, (WPM_LOW - words_per_minute) // 5)
            elif words_per_minute > WPM_HIGH:
                # Too fast: up to 20 points off.
                fluency_score -= min(20, (words_per_minute - WPM_HIGH) // 5)

        fluency_score = max(0, min(100, fluency_score))

        if filler_count == 0 and repeated_count == 0:
            hesitation_note = "Clear delivery with no filler words detected."
        elif filler_count > 0 and repeated_count > 0:
            hesitation_note = (
                f"Some hesitation: {filler_count} filler word(s) and "
                f"{repeated_count} repeated word(s). "
                "Try pausing silently instead of filling the gap."
            )
        elif filler_count > 0:
            hesitation_note = (
                f"{filler_count} filler word(s) detected "
                "(um/uh/er). Try pausing silently instead."
            )
        else:
            hesitation_note = (
                f"{repeated_count} repeated word(s) detected. "
                "Slow down slightly before starting a sentence."
            )

        if words_per_minute is not None and (
            words_per_minute < WPM_LOW or words_per_minute > WPM_HIGH
        ):
            hesitation_note += (
                f" Speaking rate is {words_per_minute} words per minute; "
                f"aim for roughly {WPM_LOW}-{WPM_HIGH}."
            )

    return {
        "words": words,
        "words_per_minute": words_per_minute,
        "answer_seconds": seconds,
        "filler_count": filler_count,
        "repeated_word_count": repeated_count,
        "fluency_score": fluency_score,
        "hesitation_note": hesitation_note,
    }
