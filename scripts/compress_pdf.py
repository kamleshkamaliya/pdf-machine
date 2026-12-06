import sys
import os
import json
import shutil
import tempfile
import pymupdf

MAX_FILE_SIZE = 50 * 1024 * 1024
MAX_PAGES = 500

PROFILES = {
    "balanced": [
        (200, 150, 80),
        (170, 120, 70),
    ],
    "extreme": [
        (150, 110, 65),
        (120, 90, 50),
        (100, 72, 35),
    ],
}


def compress_pdf(input_path, output_path, mode, target_size=0):
    if mode not in PROFILES:
        raise ValueError("Invalid compression mode.")

    if target_size < 0:
        raise ValueError("Invalid target size.")

    original_size = os.path.getsize(input_path)

    if not 0 < original_size <= MAX_FILE_SIZE:
        raise ValueError("Invalid file size.")

    # Verify image compression support
    if not hasattr(pymupdf.Document, "rewrite_images"):
        raise RuntimeError("Unsupported PyMuPDF version.")

    # Validate the source document
    with pymupdf.open(input_path) as source:
        if not source.is_pdf or source.needs_pass:
            raise ValueError("Invalid or protected PDF.")

        page_count = len(source)

        if not 1 <= page_count <= MAX_PAGES:
            raise ValueError("Page limit exceeded.")

    # Keep the original file as the initial result
    shutil.copyfile(input_path, output_path)

    best_size = original_size
    used_profile = "original"
    attempts = 0

    if target_size > 0 and best_size <= target_size:
        return build_result(
            original_size,
            best_size,
            target_size,
            page_count,
            used_profile,
            attempts
        )

    profiles = PROFILES[mode]

    # Use one profile when no target size is requested
    if target_size == 0:
        profiles = profiles[:1]

    with tempfile.TemporaryDirectory(
        prefix="pdfmachine-compress-",
        dir=os.path.dirname(os.path.abspath(output_path))
    ) as temp_dir:

        for index, profile in enumerate(profiles):
            threshold, dpi, quality = profile

            candidate_path = os.path.join(
                temp_dir,
                f"candidate_{index}.pdf"
            )

            attempts += 1

            try:
                # Always compress from the original document
                with pymupdf.open(input_path) as doc:

                    # Optimize embedded images without rasterizing pages
                    doc.rewrite_images(
                        dpi_threshold=threshold,
                        dpi_target=dpi,
                        quality=quality,
                        lossy=True,
                        lossless=True,
                        bitonal=False,
                        color=True,
                        gray=False,
                        set_to_gray=False
                    )

                    # Optimize the PDF structure and streams
                    doc.save(
                        candidate_path,
                        garbage=3,
                        deflate=True,
                        deflate_images=True,
                        deflate_fonts=True
                    )

                candidate_size = os.path.getsize(
                    candidate_path
                )

                # Verify the candidate document
                with pymupdf.open(candidate_path) as result:
                    if len(result) != page_count:
                        raise ValueError("Page count changed.")

                # Retain only smaller results
                if 0 < candidate_size < best_size:
                    shutil.copyfile(
                        candidate_path,
                        output_path
                    )

                    best_size = candidate_size
                    used_profile = mode

                # Stop once the requested target is reached
                if target_size > 0 and best_size <= target_size:
                    break

            finally:
                if os.path.exists(candidate_path):
                    os.remove(candidate_path)

    return build_result(
        original_size,
        best_size,
        target_size,
        page_count,
        used_profile,
        attempts
    )


def build_result(
    original_size,
    final_size,
    target_size,
    page_count,
    profile,
    attempts
):
    saved_bytes = original_size - final_size

    saved_percent = round(
        (saved_bytes / original_size) * 100,
        2
    )

    return {
        "success": True,
        "originalSize": original_size,
        "finalSize": final_size,
        "savedBytes": saved_bytes,
        "savedPercent": saved_percent,
        "originalReturned": final_size == original_size,
        "targetSize": target_size,
        "targetReached": (
            final_size <= target_size
            if target_size > 0
            else None
        ),
        "pageCount": page_count,
        "profile": profile,
        "attempts": attempts
    }


if __name__ == "__main__":
    try:
        # Validate command-line arguments
        if len(sys.argv) not in (4, 5):
            raise ValueError("Invalid arguments.")

        input_path = sys.argv[1]
        output_path = sys.argv[2]
        mode = sys.argv[3]

        target_size = (
            int(sys.argv[4])
            if len(sys.argv) == 5
            else 0
        )

        result = compress_pdf(
            input_path,
            output_path,
            mode,
            target_size
        )

        print(json.dumps(result))

    except ValueError:
        print(
            json.dumps({
                "success": False,
                "error": "Invalid PDF or processing limit exceeded."
            })
        )
        sys.exit(2)

    except Exception:
        print(
            json.dumps({
                "success": False,
                "error": "Image compression failed."
            })
        )
        sys.exit(1)
