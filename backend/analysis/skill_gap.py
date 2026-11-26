"""
Skill-Gap Detection (AI Analysis Engine).

Compares the skills extracted from a candidate's answers / resume
against the required skills for the interview domain (taxonomy)
and reports what is present, what is missing, and the coverage
percentage. Rule-based — no model is involved.
"""

from analysis.skill_taxonomy import normalize_domain, required_skills_for


def analyze_skill_gap(found_skills, domain: str = "general") -> dict:
    """
    found_skills: list of canonical skill names (from
    nlp_analysis.extract_skills). Duplicates are ignored and
    order is normalised to the taxonomy's required-skills order.
    """
    domain_key = normalize_domain(domain)
    required = required_skills_for(domain_key)

    found_set = set(found_skills or [])
    found = [skill for skill in required if skill in found_set]
    # Skills found that are not in this domain's required list are
    # still worth reporting — they are real evidence, just not
    # required for this domain.
    extra = sorted(skill for skill in found_set if skill not in required)
    missing = [skill for skill in required if skill not in found_set]

    coverage_pct = round(len(found) / len(required) * 100) if required else 0

    return {
        "domain": domain_key,
        "found": found + extra,
        "missing": missing,
        "coverage_pct": coverage_pct,
        "required": required,
    }
