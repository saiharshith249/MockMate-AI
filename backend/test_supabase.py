from supabase_client import supabase


resume_id = "73df14f4-c77d-415a-b461-93f0e3eb2bb6"


print("Testing Supabase UPDATE...")


try:
    result = (
        supabase
        .table("resumes")
        .update({
            "analysis_status": "testing"
        })
        .eq("id", resume_id)
        .execute()
    )

    print("\nUPDATE RESULT:")
    print(result.data)

except Exception as error:
    print("\nUPDATE ERROR:")
    print(error)