from pathlib import Path

from pdf_parser import extract_text_from_pdf


pdf_path = Path("test_resume.pdf")

if not pdf_path.exists():
    raise FileNotFoundError(
        "test_resume.pdf was not found in the backend folder."
    )

pdf_bytes = pdf_path.read_bytes()

text = extract_text_from_pdf(pdf_bytes)

print("\n========== EXTRACTED RESUME TEXT ==========\n")
print(text)
print("\n============================================")