"""
Question-set rotation — MockMate AI.

Remembers which curated question set (see question_sets.py) a user
last received, per (user, domain, difficulty), and hands out the next
one in the cycle 0 -> 1 -> 2 -> 0 ... so consecutive interviews for
the same domain/difficulty never repeat a set.

Storage: the `question_set_rotation` table in Supabase (see
backend/supabase_migrations/003_question_set_rotation.sql), one row
per (user_id, domain, difficulty) holding `last_set_index`. The
rotation is advanced when questions are generated (interview start),
not when the interview is saved, so an abandoned interview still
counts as having used that set.

Resilience (by design — the code must work even if the migration has
not been run yet, and the backend must keep serving questions if
Supabase is unreachable):
  * The Supabase client is imported lazily, inside the function, so
    a missing SUPABASE_URL / SUPABASE_SECRET_KEY never breaks import.
  * ANY failure talking to Supabase (table missing, network error,
    bad credentials, ...) falls back to a process-local in-memory
    counter keyed the same way. Rotation still cycles correctly
    within a running process; it just does not survive a restart
    until the migration is applied.
  * A failure never raises: the worst case is returning set 0.

User identity: the frontend (Interview.jsx) currently calls
POST /api/interview/questions with only {domain, difficulty}, so
callers without a user_id rotate under the shared "anonymous" key.
That still guarantees consecutive interviews get different sets.
Once the frontend sends its Supabase auth user id (it already has it
at save time), rotation automatically becomes strictly per-user,
with no code change needed here.
"""

from question_sets import NUM_SETS, normalize_question_domain

_ANONYMOUS_USER = "anonymous"
_TABLE = "question_set_rotation"

# Process-local fallback counters: (user_id, domain, difficulty) ->
# last set index handed out. Used only when Supabase is unavailable.
_memory_counters = {}


def _normalize_difficulty(difficulty) -> str:
    level = str(difficulty or "Medium").strip().title()
    if level not in ("Easy", "Medium", "Hard"):
        return "Medium"
    return level


def _next_from_supabase(user_id: str, domain_key: str, difficulty: str) -> int:
    """
    Read the last used set from Supabase, advance it, and store the
    new value. Raises on any Supabase problem — the caller falls
    back to the in-memory counter.
    """
    # Lazy import: supabase_client raises at import time when the
    # env vars are missing, and this module must stay importable
    # without Supabase (e.g. unit tests, offline dev).
    from supabase_client import supabase

    result = (
        supabase
        .table(_TABLE)
        .select("last_set_index")
        .eq("user_id", user_id)
        .eq("domain", domain_key)
        .eq("difficulty", difficulty)
        .execute()
    )

    last = -1
    if result.data:
        last = int(result.data[0].get("last_set_index", -1))

    next_index = (last + 1) % NUM_SETS

    (
        supabase
        .table(_TABLE)
        .upsert(
            {
                "user_id": user_id,
                "domain": domain_key,
                "difficulty": difficulty,
                "last_set_index": next_index,
            },
            on_conflict="user_id,domain,difficulty",
        )
        .execute()
    )

    return next_index


def _next_from_memory(user_id: str, domain_key: str, difficulty: str) -> int:
    """Process-local fallback: same cycle, no persistence."""
    key = (user_id, domain_key, difficulty)
    next_index = (_memory_counters.get(key, -1) + 1) % NUM_SETS
    _memory_counters[key] = next_index
    return next_index


def next_set_index(domain, difficulty, user_id=None) -> int:
    """
    Return the question-set index (0, 1 or 2) to use for this
    interview, and record it as the last used set for this
    (user, domain, difficulty).

    `user_id` is optional: callers that do not know the user yet
    (the current frontend) rotate under the shared "anonymous" key.
    Never raises.
    """
    user_key = str(user_id or "").strip() or _ANONYMOUS_USER
    domain_key = normalize_question_domain(domain)
    level = _normalize_difficulty(difficulty)

    try:
        return _next_from_supabase(user_key, domain_key, level)
    except Exception as error:
        print(
            "Question set rotation: Supabase unavailable "
            f"({error}); using in-memory counter. "
            "Apply backend/supabase_migrations/003_"
            "question_set_rotation.sql to persist rotation."
        )
        return _next_from_memory(user_key, domain_key, level)
