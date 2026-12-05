import sys
import os
import re
import pymupdf as fitz

MAX_PAGES = 500
MAX_OUTPUT_SIZE = 100 * 1024 * 1024


def split_pdf(input_path, output_dir, mode, range_str=""):
    os.makedirs(output_dir, exist_ok=True)
    total_output_size = 0

    # Open the source PDF
    with fitz.open(input_path) as doc:
        if doc.needs_pass:
            raise ValueError("Password-protected PDF.")

        total_pages = len(doc)

        if total_pages == 0:
            raise ValueError("PDF contains no pages.")

        # Save selected pages and enforce output limits
        def save_pages(start, end, filename):
            nonlocal total_output_size

            output_path = os.path.join(output_dir, filename)

            with fitz.open() as new_doc:
                new_doc.insert_pdf(
                    doc,
                    from_page=start - 1,
                    to_page=end - 1
                )
                new_doc.save(output_path)

            total_output_size += os.path.getsize(output_path)

            if total_output_size > MAX_OUTPUT_SIZE:
                raise ValueError("Output size limit exceeded.")

        # Split every page into a separate PDF
        if mode == "all":
            if total_pages > MAX_PAGES:
                raise ValueError("Page limit exceeded.")

            for page in range(1, total_pages + 1):
                save_pages(page, page, f"page_{page}.pdf")

        # Extract a selected page range
        elif mode == "range":
            if not re.fullmatch(
                r"[1-9]\d{0,5}(-[1-9]\d{0,5})?",
                range_str
            ):
                raise ValueError("Invalid page range.")

            parts = range_str.split("-")
            start = int(parts[0])
            end = int(parts[-1])

            if not 1 <= start <= end <= total_pages:
                raise ValueError("Page range out of bounds.")

            if end - start + 1 > MAX_PAGES:
                raise ValueError("Page limit exceeded.")

            save_pages(
                start,
                end,
                f"extracted_{start}-{end}.pdf"
            )

        else:
            raise ValueError("Invalid split mode.")

    print("SUCCESS")


if __name__ == "__main__":
    try:
        # Validate command-line arguments
        if len(sys.argv) < 4:
            raise ValueError("Missing arguments.")

        input_path = sys.argv[1]
        output_dir = sys.argv[2]
        mode = sys.argv[3]
        range_str = sys.argv[4] if len(sys.argv) > 4 else ""

        split_pdf(input_path, output_dir, mode, range_str)

    except ValueError:
        print("ERROR: Invalid input or processing limit.")
        sys.exit(2)

    except Exception:
        print("ERROR: PDF processing failed.")
        sys.exit(1)
