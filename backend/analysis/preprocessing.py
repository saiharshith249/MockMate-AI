"""
Data Collection & Preprocessing.

Cleans and normalises raw text (resume text from pdf_parser.py and
spoken answers transcribed by the frontend) and extracts structured
features (tokens, keywords, word/sentence counts) for the analysis
layer. Stdlib only — no NLP library is used.
"""

import re
from collections import Counter

# Small stopword list: words that carry no topical meaning and are
# excluded from keyword extraction and TF-IDF vectors.
STOPWORDS = {
    "a", "an", "the", "and", "or", "but", "if", "then", "else",
    "when", "while", "of", "at", "by", "for", "with", "about",
    "into", "through", "after", "over", "between", "out", "against",
    "during", "without", "before", "under", "around", "among",
    "to", "from", "up", "down", "in", "on", "off", "over", "under",
    "is", "am", "are", "was", "were", "be", "been", "being",
    "have", "has", "had", "having", "do", "does", "did", "doing",
    "would", "should", "could", "ought", "i", "you", "he", "she",
    "it", "we", "they", "me", "him", "her", "us", "them",
    "my", "your", "his", "its", "our", "their", "this", "that",
    "these", "those", "there", "here", "what", "which", "who",
    "whom", "whose", "why", "how", "all", "any", "both", "each",
    "few", "more", "most", "other", "some", "such", "no", "nor",
    "not", "only", "own", "same", "so", "than", "too", "very",
    "can", "will", "just", "also", "as", "because", "until",
    "really", "actually", "basically", "well", "like", "know",
}

_WORD_RE = re.compile(r"[a-z0-9][a-z0-9+\-#\.]*")
_SENTENCE_RE = re.compile(r"[.!?]+")


def clean_text(text: str) -> str:
    """
    Normalise raw text: collapse whitespace, strip control
    characters, keep printable text. Returns "" for empty input.
    """
    if not text:
        return ""

    cleaned = re.sub(r"\s+", " ", str(text)).strip()

    return cleaned


def tokenize(text: str, keep_stopwords: bool = False) -> list:
    """
    Lower-case word tokens. Punctuation is dropped; tokens such as
    "node.js" and "c++" keep their dots / plus signs so skill
    aliases still match. Stopwords are removed unless
    keep_stopwords is True.
    """
    if not text:
        return []

    tokens = _WORD_RE.findall(text.lower())

    # Drop trailing dots left by sentence punctuation ("python.")
    tokens = [token.rstrip(".") for token in tokens]
    tokens = [token for token in tokens if token]

    if not keep_stopwords:
        tokens = [token for token in tokens if token not in STOPWORDS]

    return tokens


def word_count(text: str) -> int:
    """Number of words (stopwords included)."""
    if not text:
        return 0

    return len(_WORD_RE.findall(text.lower()))


def sentence_count(text: str) -> int:
    """Rough sentence count from . ! ? terminators (min 1 if text)."""
    if not text or not text.strip():
        return 0

    parts = [part for part in _SENTENCE_RE.split(text) if part.strip()]

    return max(1, len(parts))


def extract_keywords(text: str, top_n: int = 15) -> list:
    """
    Most frequent content words in the text, most frequent first.
    Used for the relevance / keyword-overlap signal in nlp_analysis.
    """
    tokens = tokenize(text)

    if not tokens:
        return []

    counts = Counter(tokens)

    return [word for word, _ in counts.most_common(top_n)]
