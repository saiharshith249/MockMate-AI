"""
Text / NLP Analysis (Multi-Modal Analysis Layer).

Stdlib-only, rule-based text analysis of a candidate's answer
against the interview question:

- keyword & skill extraction (via the skill taxonomy)
- answer relevance: TF-IDF cosine similarity between question
  and answer, blended with question-keyword overlap
- sentiment: positive / negative cue-word counts

Honesty note — TF-IDF, not BERT:
    The similarity here is TF-IDF cosine similarity (term
    frequency x inverse document frequency over the two texts).
    It measures shared vocabulary, not meaning: "Python is slow"
    and "Python is fast" look similar to it. It is labelled as
    TF-IDF everywhere it is returned.

BERT-ready interface:
    embed_text(text) is the seam where a real embedding model
    would plug in. It currently raises NotImplementedError with
    instructions, and SemanticSimilarity.similarity() documents
    that it uses TF-IDF until an embedding model is wired up.
    No BERT dependency is added (stdlib only, by design).
"""

import math
import re
from collections import Counter

from analysis.preprocessing import clean_text, tokenize, extract_keywords
from analysis.skill_taxonomy import SKILL_ALIASES

POSITIVE_WORDS = {
    "good", "great", "excellent", "strong", "effective", "efficient",
    "improved", "improve", "success", "successful", "helpful",
    "confident", "enjoy", "love", "like", "passionate", "excited",
    "easy", "clear", "useful", "valuable", "reliable", "robust",
    "flexible", "scalable", "fast", "simple",
}

NEGATIVE_WORDS = {
    "bad", "poor", "difficult", "hard", "problem", "issue", "error",
    "bug", "fail", "failed", "failure", "slow", "confusing",
    "confused", "struggle", "struggled", "weak", "limited",
    "wrong", "broken", "frustrating", "complicated", "risky",
}


def embed_text(text: str):
    """
    BERT-ready interface (not implemented).

    When a sentence-embedding model is available, implement this
    to return a list of floats for the text, then change
    SemanticSimilarity.similarity() to use cosine similarity over
    embeddings instead of TF-IDF vectors. Until then it raises
    NotImplementedError on purpose — the code must never pretend
    TF-IDF vectors are BERT embeddings.
    """
    raise NotImplementedError(
        "No embedding model is wired up. "
        "Implement embed_text() with a sentence-embedding model "
        "(e.g. BERT / sentence-transformers) and update "
        "SemanticSimilarity.similarity() to use it. "
        "Current similarity is TF-IDF cosine — see README."
    )


class SemanticSimilarity:
    """
    Similarity between two texts.

    Current method: "tf-idf-cosine" (see module docstring).
    Swap in embed_text() embeddings here when a model exists.
    """

    method = "tf-idf-cosine"

    @staticmethod
    def _tfidf_vector(tokens_a, tokens_b):
        """
        TF-IDF vectors for two documents, with smoothed IDF
        (log(1 + N/df)) so terms shared by both documents still
        count — plain log(N/df) would zero them out with N=2.
        """
        docs = [Counter(tokens_a), Counter(tokens_b)]
        vocab = sorted(set(tokens_a) | set(tokens_b))
        n_docs = 2

        vector_a = []
        vector_b = []
        for term in vocab:
            doc_freq = sum(1 for doc in docs if doc[term] > 0)
            idf = math.log(1 + n_docs / doc_freq)
            vector_a.append((docs[0][term] / max(1, len(tokens_a))) * idf)
            vector_b.append((docs[1][term] / max(1, len(tokens_b))) * idf)

        return vector_a, vector_b

    @classmethod
    def similarity(cls, text_a: str, text_b: str) -> float:
        """Cosine similarity 0.0-1.0 between two texts (TF-IDF)."""
        tokens_a = tokenize(text_a)
        tokens_b = tokenize(text_b)

        if not tokens_a or not tokens_b:
            return 0.0

        vector_a, vector_b = cls._tfidf_vector(tokens_a, tokens_b)

        dot = sum(a * b for a, b in zip(vector_a, vector_b))
        norm_a = math.sqrt(sum(a * a for a in vector_a))
        norm_b = math.sqrt(sum(b * b for b in vector_b))

        if norm_a == 0 or norm_b == 0:
            return 0.0

        return max(0.0, min(1.0, dot / (norm_a * norm_b)))


def extract_skills(text: str) -> list:
    """
    Skills found in free text, using SKILL_ALIASES.

    Multi-word aliases are matched as phrases in the lower-cased
    text; single-word aliases are matched as whole tokens, so
    "java" does not match inside "javascript".
    """
    if not text:
        return []

    lowered = " " + re.sub(r"[^a-z0-9+\-# ]", " ", text.lower()) + " "
    tokens = set(tokenize(text, keep_stopwords=True))

    found = []
    for skill, aliases in SKILL_ALIASES.items():
        for alias in aliases:
            if " " in alias:
                if f" {alias} " in lowered:
                    found.append(skill)
                    break
            elif alias in tokens:
                found.append(skill)
                break

    return found


def analyze_sentiment(text: str) -> dict:
    """Positive / negative cue-word counts and a -1..1 score."""
    tokens = tokenize(text, keep_stopwords=True)

    positive_count = sum(1 for token in tokens if token in POSITIVE_WORDS)
    negative_count = sum(1 for token in tokens if token in NEGATIVE_WORDS)

    total = positive_count + negative_count
    if total == 0:
        label = "neutral"
        score = 0.0
    else:
        score = round((positive_count - negative_count) / total, 2)
        if score > 0.2:
            label = "positive"
        elif score < -0.2:
            label = "negative"
        else:
            label = "neutral"

    return {
        "label": label,
        "score": score,
        "positive_count": positive_count,
        "negative_count": negative_count,
    }


def analyze_text(question: str, answer: str, domain: str = "general") -> dict:
    """
    Full Text/NLP analysis for one question/answer pair.

    relevance_score (0-100) = 60% TF-IDF cosine similarity +
    40% question-keyword overlap. similarity_score is the raw
    TF-IDF cosine as 0-100, labelled honestly by its name.
    """
    question = clean_text(question or "")
    answer = clean_text(answer or "")

    similarity = SemanticSimilarity.similarity(question, answer)

    question_keywords = extract_keywords(question, top_n=10)
    answer_tokens = set(tokenize(answer))
    if question_keywords:
        overlap = sum(
            1 for keyword in question_keywords if keyword in answer_tokens
        ) / len(question_keywords)
    else:
        overlap = 0.0

    relevance_score = round(0.6 * similarity * 100 + 0.4 * overlap * 100)

    return {
        "skills_found": extract_skills(answer),
        "keywords": extract_keywords(answer, top_n=10),
        "relevance_score": max(0, min(100, relevance_score)),
        "similarity_score": round(similarity * 100),
        "similarity_method": SemanticSimilarity.method,
        "keyword_overlap_pct": round(overlap * 100),
        "sentiment": analyze_sentiment(answer),
    }
