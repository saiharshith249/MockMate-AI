from pathlib import Path

from pdf_parser import extract_text_from_pdf
from resume_analyzer import analyze_resume


pdf_path = Path("test_resume.pdf")

pdf_bytes = pdf_path.read_bytes()

resume_text = extract_text_from_pdf(pdf_bytes)

if not resume_text:
    raise ValueError("No text was extracted from the resume.")

result = analyze_resume(resume_text)

print("\n========== GEMINI RESUME ANALYSIS ==========\n")
print(result)
print("\n============================================")