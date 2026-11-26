"""
Skill taxonomy for the AI Analysis Engine.

Canonical skill names, the aliases that map free text onto them,
the required skills per interview domain, and the rule-based
career-role map per domain.

This is a hand-written taxonomy, not a learned model. It is the
single source of truth for skill extraction (nlp_analysis),
skill-gap detection (skill_gap) and career recommendations
(career_recommendation), so all three always agree on skill names.
"""

# ------------------------------------------------------------------
# Canonical skills and their aliases.
# Keys are the canonical display names. Values are lowercase
# phrases that count as evidence of that skill in free text.
# Multi-word aliases are matched as phrases; single words as tokens.
# ------------------------------------------------------------------

SKILL_ALIASES = {
    "Python": ["python", "py"],
    "JavaScript": ["javascript", "js", "ecmascript"],
    "Java": ["java"],
    "HTML": ["html", "html5"],
    "CSS": ["css", "css3"],
    "React": ["react", "reactjs", "react.js"],
    "Node.js": ["node.js", "nodejs", "node js", "node"],
    "TypeScript": ["typescript", "ts"],
    "SQL": ["sql", "mysql", "postgresql", "postgres", "sqlite"],
    "Git": ["git", "github", "gitlab", "version control"],
    "Data Structures": ["data structures", "dsa", "linked list", "arrays"],
    "Algorithms": ["algorithms", "algorithm"],
    "OOP": ["oop", "object oriented", "object-oriented", "object oriented programming"],
    "REST APIs": ["rest api", "rest apis", "restful", "rest api design"],
    "Problem Solving": ["problem solving", "problem-solving"],
    "Testing": ["testing", "unit testing", "pytest", "jest"],
    "Flask": ["flask"],
    "Django": ["django"],
    "Spring Boot": ["spring boot", "spring"],
    "Multithreading": ["multithreading", "multithreaded", "concurrency", "threads"],
    "Hooks": ["hooks", "usestate", "useeffect"],
    "State Management": ["state management", "redux", "context api"],
    "Statistics": ["statistics", "statistical", "probability"],
    "Machine Learning": ["machine learning", "ml", "deep learning"],
    "Pandas": ["pandas"],
    "NumPy": ["numpy"],
    "Data Visualization": ["data visualization", "visualization", "matplotlib", "power bi", "tableau"],
    "Scikit-learn": ["scikit-learn", "sklearn", "scikit learn"],
    "Communication": ["communication", "communicate"],
    "Responsive Design": ["responsive design", "responsive", "media queries"],
    "Teamwork": ["teamwork", "team work", "collaboration", "collaborate"],
    "Time Management": ["time management"],
    "Adaptability": ["adaptability", "adaptable"],
    "Critical Thinking": ["critical thinking"],
    "DOM": ["dom", "document object model"],
}

# ------------------------------------------------------------------
# Required skills per interview domain (6-10 each).
# Domain keys are normalised by normalize_domain().
# ------------------------------------------------------------------

REQUIRED_SKILLS = {
    "python": [
        "Python", "Data Structures", "Algorithms", "OOP", "SQL",
        "Git", "Problem Solving", "REST APIs", "Flask", "Testing",
    ],
    "javascript": [
        "JavaScript", "HTML", "CSS", "React", "Node.js",
        "TypeScript", "Git", "REST APIs", "Problem Solving", "DOM",
    ],
    "java": [
        "Java", "OOP", "Data Structures", "Algorithms", "Spring Boot",
        "SQL", "Git", "Multithreading", "Problem Solving", "REST APIs",
    ],
    "react": [
        "React", "JavaScript", "HTML", "CSS", "Hooks",
        "State Management", "TypeScript", "Git", "REST APIs", "Testing",
    ],
    "data science": [
        "Python", "Statistics", "Machine Learning", "Pandas", "NumPy",
        "SQL", "Data Visualization", "Scikit-learn",
        "Problem Solving", "Communication",
    ],
    "web development": [
        "HTML", "CSS", "JavaScript", "React", "Node.js",
        "REST APIs", "Git", "SQL", "Responsive Design", "Problem Solving",
    ],
    "general": [
        "Communication", "Problem Solving", "Teamwork",
        "Time Management", "Adaptability", "Critical Thinking",
        "Python", "Git", "SQL", "Presentation",
    ],
}

# "Presentation" is listed under General but has no alias entry
# above, so give it one here to keep extraction consistent.
SKILL_ALIASES.setdefault("Presentation", ["presentation", "presenting"])

# ------------------------------------------------------------------
# Career roles per domain (3 each). Required skills use the
# canonical names above. Suitability is computed in
# career_recommendation.py as coverage of these required skills.
# ------------------------------------------------------------------

CAREER_ROLES = {
    "python": [
        {
            "role": "Backend Developer",
            "required_skills": ["Python", "REST APIs", "SQL", "Django", "Git"],
            "description": "Builds server-side applications and APIs with Python.",
        },
        {
            "role": "Data Analyst",
            "required_skills": ["Python", "SQL", "Pandas", "Data Visualization", "Statistics"],
            "description": "Turns data into reports and insights with Python and SQL.",
        },
        {
            "role": "Automation Engineer",
            "required_skills": ["Python", "Testing", "Git", "Problem Solving", "Algorithms"],
            "description": "Writes scripts and tests that automate repetitive work.",
        },
    ],
    "javascript": [
        {
            "role": "Frontend Developer",
            "required_skills": ["JavaScript", "HTML", "CSS", "React", "Git"],
            "description": "Builds interactive user interfaces for the web.",
        },
        {
            "role": "Full-Stack Developer",
            "required_skills": ["JavaScript", "Node.js", "React", "REST APIs", "SQL"],
            "description": "Works across frontend and backend with JavaScript.",
        },
        {
            "role": "UI Developer",
            "required_skills": ["JavaScript", "HTML", "CSS", "Responsive Design", "DOM"],
            "description": "Focuses on pixel-accurate, responsive interfaces.",
        },
    ],
    "java": [
        {
            "role": "Java Backend Developer",
            "required_skills": ["Java", "Spring Boot", "REST APIs", "SQL", "Git"],
            "description": "Builds enterprise backend services with Java and Spring Boot.",
        },
        {
            "role": "Android Developer",
            "required_skills": ["Java", "OOP", "Data Structures", "Git", "Problem Solving"],
            "description": "Builds Android apps with Java.",
        },
        {
            "role": "Enterprise Developer",
            "required_skills": ["Java", "OOP", "Multithreading", "SQL", "Algorithms"],
            "description": "Works on large, concurrent enterprise systems in Java.",
        },
    ],
    "react": [
        {
            "role": "React Frontend Developer",
            "required_skills": ["React", "JavaScript", "HTML", "CSS", "Hooks"],
            "description": "Builds modern single-page apps with React.",
        },
        {
            "role": "Frontend Engineer",
            "required_skills": ["React", "TypeScript", "State Management", "Testing", "Git"],
            "description": "Builds and tests production-grade React applications.",
        },
        {
            "role": "UI Engineer",
            "required_skills": ["React", "CSS", "Responsive Design", "JavaScript", "HTML"],
            "description": "Focuses on reusable components and responsive UI.",
        },
    ],
    "data science": [
        {
            "role": "Data Scientist",
            "required_skills": ["Python", "Statistics", "Machine Learning", "Pandas", "SQL"],
            "description": "Builds models and finds patterns in data.",
        },
        {
            "role": "Machine Learning Engineer",
            "required_skills": ["Python", "Machine Learning", "Scikit-learn", "NumPy", "Problem Solving"],
            "description": "Trains and deploys machine learning models.",
        },
        {
            "role": "Data Analyst",
            "required_skills": ["Python", "SQL", "Pandas", "Data Visualization", "Communication"],
            "description": "Analyses data and presents findings to stakeholders.",
        },
    ],
    "web development": [
        {
            "role": "Web Developer",
            "required_skills": ["HTML", "CSS", "JavaScript", "React", "Git"],
            "description": "Builds websites and web applications.",
        },
        {
            "role": "Full-Stack Developer",
            "required_skills": ["JavaScript", "Node.js", "React", "REST APIs", "SQL"],
            "description": "Works across frontend and backend of web apps.",
        },
        {
            "role": "Frontend Developer",
            "required_skills": ["HTML", "CSS", "JavaScript", "Responsive Design", "React"],
            "description": "Builds responsive user interfaces for the web.",
        },
    ],
    "general": [
        {
            "role": "Software Developer",
            "required_skills": ["Problem Solving", "Python", "Git", "Communication", "SQL"],
            "description": "General software development across languages and teams.",
        },
        {
            "role": "Junior Developer",
            "required_skills": ["Problem Solving", "Communication", "Teamwork", "Python", "Git"],
            "description": "Entry-level development role with mentoring and learning.",
        },
        {
            "role": "Technical Support Engineer",
            "required_skills": ["Communication", "Problem Solving", "Critical Thinking", "Time Management", "Teamwork"],
            "description": "Helps users solve technical problems and escalates bugs.",
        },
    ],
}

# ------------------------------------------------------------------
# Domain normalisation: free-form domain strings from the frontend
# (e.g. "Data-Science", "web dev", "React.js") -> taxonomy keys.
# Unknown domains fall back to "general".
# ------------------------------------------------------------------

_DOMAIN_ALIASES = {
    "python": "python",
    "py": "python",
    "javascript": "javascript",
    "js": "javascript",
    "java": "java",
    "react": "react",
    "reactjs": "react",
    "react.js": "react",
    "data science": "data science",
    "data-science": "data science",
    "data_science": "data science",
    "datascience": "data science",
    "ds": "data science",
    "ml": "data science",
    "machine learning": "data science",
    "web development": "web development",
    "web-development": "web development",
    "web dev": "web development",
    "webdev": "web development",
    "web": "web development",
    "general": "general",
}


def normalize_domain(domain) -> str:
    """Map a free-form domain string to a taxonomy key."""
    if not domain:
        return "general"

    key = str(domain).strip().lower()

    if key in REQUIRED_SKILLS:
        return key

    if key in _DOMAIN_ALIASES:
        return _DOMAIN_ALIASES[key]

    return "general"


def required_skills_for(domain) -> list:
    """Required skills for a domain (normalised, "general" fallback)."""
    return list(REQUIRED_SKILLS[normalize_domain(domain)])


def career_roles_for(domain) -> list:
    """Career roles for a domain (normalised, "general" fallback)."""
    return list(CAREER_ROLES[normalize_domain(domain)])
