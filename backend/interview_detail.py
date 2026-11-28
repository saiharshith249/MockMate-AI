# ============================================================
# Interview detail endpoint (additive).
# GET /api/interviews/{interview_id}
# Returns one saved interview with its full evaluations,
# answers, skill gap and careers, so the Performance page can
# open the full report for a past interview.
# The list endpoint only returns summary columns, so this
# endpoint exists separately. No existing endpoint is changed.
# ============================================================

from typing import Optional

from fastapi import APIRouter

router = APIRouter()


@router.get("/api/interviews/{interview_id}")
async def get_interview_detail(
    interview_id: str,
    user_id: Optional[str] = None,
):
    try:
        from supabase_client import supabase

        query = (
            supabase
            .table("interviews")
            .select(
                "id, user_id, domain, difficulty, overall_score,"
                " evaluations, answers, skill_gap, careers, created_at"
            )
            .eq("id", interview_id)
        )

        if user_id:
            query = query.eq("user_id", user_id)

        result = query.execute()
        rows = result.data or []

        if not rows:
            return {
                "status": "error",
                "message": "Interview not found",
            }

        return {
            "status": "success",
            "interview": rows[0],
        }

    except Exception as error:
        print("GET INTERVIEW DETAIL ERROR:", error)

        return {
            "status": "error",
            "message": str(error),
        }
