
import sys
import os
import re
import math
import subprocess
import unicodedata

import pymupdf

from pdf2docx import Converter
from docx import Document
from docx.shared import Pt, Inches


MAX_FILE_SIZE = 50 * 1024 * 1024
MAX_PAGES = 100
MAX_OCR_PAGES = 10
MAX_IMAGE_PIXELS = 8_000_000


# Validate the input document
def validate_pdf(pdf_file):
    if not os.path.isfile(pdf_file):
        raise ValueError("Input PDF does not exist.")

    file_size = os.path.getsize(pdf_file)

    if not 0 < file_size <= MAX_FILE_SIZE:
        raise ValueError("Invalid PDF file size.")

    with pymupdf.open(pdf_file) as doc:
        if not doc.is_pdf or doc.needs_pass:
            raise ValueError(
                "Invalid or password-protected PDF."
            )

        if not 1 <= len(doc) <= MAX_PAGES:
            raise ValueError("PDF page limit exceeded.")


# Convert text-based PDFs while preserving document structure
def standard_conversion(pdf_file, docx_file):
    converter = Converter(pdf_file)

    try:
        converter.convert(
            docx_file,
            start=0,
            end=None,
            multi_processing=False,
            ignore_page_error=False,
            parse_lattice_table=True,
            parse_stream_table=True,
            delete_end_line_hyphen=False
        )

    finally:
        converter.close()


# Remove characters that cannot be stored in DOCX XML
def clean_text(text):
    text = unicodedata.normalize("NFC", text)

    return "".join(
        char
        for char in text
        if char in "\n\t"
        or (
            ord(char) >= 32
            and ord(char) not in (0xFFFE, 0xFFFF)
            and not 0xD800 <= ord(char) <= 0xDFFF
        )
    )


# Extract text from an image-based PDF page
def recognize_page(page):
    scale = 200 / 72

    estimated_pixels = (
        page.rect.width
        * page.rect.height
        * scale
        * scale
    )

    # Restrict image dimensions to control memory usage
    if estimated_pixels > MAX_IMAGE_PIXELS:
        scale *= math.sqrt(
            MAX_IMAGE_PIXELS / estimated_pixels
        )

    pixmap = page.get_pixmap(
        matrix=pymupdf.Matrix(scale, scale),
        colorspace=pymupdf.csGRAY,
        alpha=False
    )

    image_data = pixmap.tobytes("png")

    environment = os.environ.copy()
    environment["OMP_THREAD_LIMIT"] = "1"

    # Run Tesseract locally without using a shell
    result = subprocess.run(
        [
            "tesseract",
            "stdin",
            "stdout",
            "-l",
            "eng",
            "--psm",
            "3"
        ],
        input=image_data,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        timeout=20,
        check=True,
        env=environment
    )

    return result.stdout.decode(
        "utf-8",
        errors="replace"
    )


# Convert scanned PDFs into editable text documents
def ocr_conversion(pdf_file, docx_file):
    output = Document()

    section = output.sections[0]
    section.top_margin = Inches(0.75)
    section.bottom_margin = Inches(0.75)
    section.left_margin = Inches(0.75)
    section.right_margin = Inches(0.75)

    normal_style = output.styles["Normal"]

    normal_style.font.name = "Arial"
    normal_style.font.size = Pt(11)

    normal_style.paragraph_format.space_after = Pt(6)
    normal_style.paragraph_format.line_spacing = 1.15

    recognized_pages = 0

    with pymupdf.open(pdf_file) as source:
        if len(source) > MAX_OCR_PAGES:
            raise ValueError(
                "OCR supports a maximum of 10 pages."
            )

        for index, page in enumerate(source):

            # Preserve existing selectable text when available
            text = page.get_text(sort=True).strip()

            if not text:
                text = recognize_page(page)

            text = clean_text(text).strip()

            # Keep source pages separated
            if index > 0:
                output.add_page_break()

            if not text:
                output.add_paragraph(
                    "[No text recognized on this page]"
                )
                continue

            recognized_pages += 1

            paragraphs = re.split(
                r"\n\s*\n",
                text
            )

            for paragraph in paragraphs:
                paragraph = paragraph.strip()

                if paragraph:
                    output.add_paragraph(paragraph)

    if recognized_pages == 0:
        raise ValueError(
            "No readable text was detected."
        )

    output.save(docx_file)


# Verify the generated Word document
def validate_output(docx_file):
    if not os.path.isfile(docx_file):
        raise RuntimeError(
            "Word document was not generated."
        )

    if os.path.getsize(docx_file) == 0:
        raise RuntimeError(
            "Generated Word document is empty."
        )

    Document(docx_file)


# Main conversion controller
def convert_pdf_to_docx(
    pdf_file,
    docx_file,
    mode="standard"
):
    validate_pdf(pdf_file)

    if mode == "standard":
        standard_conversion(
            pdf_file,
            docx_file
        )

    elif mode == "ocr":
        ocr_conversion(
            pdf_file,
            docx_file
        )

    else:
        raise ValueError(
            "Unsupported conversion mode."
        )

    validate_output(docx_file)

    print("SUCCESS")


if __name__ == "__main__":
    try:
        if len(sys.argv) not in (3, 4):
            raise ValueError("Invalid arguments.")

        input_path = sys.argv[1]
        output_path = sys.argv[2]

        conversion_mode = (
            sys.argv[3]
            if len(sys.argv) == 4
            else "standard"
        )

        convert_pdf_to_docx(
            input_path,
            output_path,
            conversion_mode
        )

    except ValueError as error:
        print(str(error), file=sys.stderr)
        sys.exit(2)

    except subprocess.TimeoutExpired:
        print("OCR timed out.", file=sys.stderr)
        sys.exit(3)

    except Exception:
        print("Conversion failed.", file=sys.stderr)
        sys.exit(1)
