"""
MockMate AI — Multi-Modal Analysis Layer.

Mirrors the Interview IQ System Architecture:

    Data Collection & Preprocessing  -> analysis.preprocessing
    Multi-Modal Analysis Layer       -> analysis.speech_analysis
                                        analysis.nlp_analysis
                                        analysis.visual_analysis
    AI Analysis Engine               -> analysis.skill_gap
                                        analysis.career_recommendation

Honesty note: the speech, NLP and visual helpers in this package are
rule-based / TF-IDF (stdlib only). The only AI call is the Groq
answer evaluation in answer_evaluator.py. Nothing here claims BERT
or CNN analysis — see analysis/README.md and nlp_analysis.py.
"""

from analysis.preprocessing import clean_text, tokenize, extract_keywords
from analysis.speech_analysis import analyze_speech
from analysis.nlp_analysis import analyze_text
from analysis.skill_gap import analyze_skill_gap
from analysis.career_recommendation import recommend_careers
from analysis.visual_analysis import analyze_visual

__all__ = [
    "clean_text",
    "tokenize",
    "extract_keywords",
    "analyze_speech",
    "analyze_text",
    "analyze_skill_gap",
    "recommend_careers",
    "analyze_visual",
]
