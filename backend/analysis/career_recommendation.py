"""
Career Recommendation Engine (AI Analysis Engine).

Rule-based mapping from a candidate's extracted skills to job
roles for the interview domain. For each role, suitability is
the percentage of that role's required skills the candidate has
shown evidence of (0-100). Roles are returned best-first.

This is a transparent rule, not a learned model: the suitability
number is exactly the skill coverage for that role, and the
missing skills are listed so the candidate can see why.
"""

from analysis.skill_taxonomy import career_roles_for, normalize_domain


def recommend_careers(found_skills, domain: str = "general") -> list:
    """
    Returns up to 3 roles for the domain, each as:
    {"role", "suitability", "missing_skills", "required_skills",
     "description"} — sorted by suitability, highest first.
    """
    found_set = set(found_skills or [])
    recommendations = []

    for role in career_roles_for(domain):
        required = role["required_skills"]
        missing = [skill for skill in required if skill not in found_set]
        covered = len(required) - len(missing)
        suitability = round(covered / len(required) * 100) if required else 0

        recommendations.append({
            "role": role["role"],
            "suitability": suitability,
            "missing_skills": missing,
            "required_skills": list(required),
            "description": role.get("description", ""),
        })

    recommendations.sort(key=lambda item: item["suitability"], reverse=True)

    return recommendations[:3]
