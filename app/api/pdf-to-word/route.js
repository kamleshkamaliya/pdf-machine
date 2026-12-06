
import { NextResponse } from "next/server";
import path from "path";
import os from "os";

import {
  mkdtemp,
  writeFile,
  readFile,
  stat,
  rm,
} from "fs/promises";

import { execFile } from "child_process";
import { promisify } from "util";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const execFilePromise = promisify(execFile);

const MAX_FILE_SIZE = 50 * 1024 * 1024;
const MAX_OUTPUT_SIZE = 100 * 1024 * 1024;

const MAX_PAGES = 100;
const MAX_OCR_PAGES = 10;

const VALID_MODES = ["standard", "ocr"];

let activeConversions = 0;

// Validate PDF structure and conversion requirements
const VALIDATE_PDF = `
import sys
import pymupdf

try:
    mode = sys.argv[2]
    max_pages = int(sys.argv[3])

    with pymupdf.open(sys.argv[1]) as doc:

        if not doc.is_pdf or doc.needs_pass:
            sys.exit(2)

        if not 1 <= len(doc) <= max_pages:
            sys.exit(3)

        if mode == "standard":
            if not any(page.get_text().strip() for page in doc):
                sys.exit(4)

except Exception:
    sys.exit(2)
`;

// Generate a safe Word document filename
function getDownloadName(filename) {
  const safeName = filename
    .replace(/\.pdf$/i, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/^\.+/, "")
    .slice(0, 120);

  return `${safeName || "converted"}.docx`;
}

export async function POST(req) {
  let tempDir;

  // Restrict simultaneous conversions
  if (activeConversions >= 1) {
    return NextResponse.json(
      {
        error:
          "The converter is busy. Please try again shortly.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": "10",
        },
      }
    );
  }

  activeConversions += 1;

  try {
    const formData = await req.formData();

    const file = formData.get("file");

    const mode =
      formData.get("mode") || "standard";

    // Validate the selected conversion mode
    if (!VALID_MODES.includes(mode)) {
      return NextResponse.json(
        {
          error: "Invalid conversion mode.",
        },
        { status: 400 }
      );
    }

    // Validate the uploaded document
    if (
      !file ||
      typeof file === "string" ||
      typeof file.arrayBuffer !== "function" ||
      !file.name.toLowerCase().endsWith(".pdf") ||
      file.size === 0
    ) {
      return NextResponse.json(
        {
          error: "Please upload a valid PDF file.",
        },
        { status: 400 }
      );
    }

    // Enforce the upload size limit
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        {
          error: "File size must not exceed 50 MB.",
        },
        { status: 413 }
      );
    }

    const buffer = Buffer.from(
      await file.arrayBuffer()
    );

    // Validate the PDF file signature
    if (
      !buffer.subarray(0, 1024).includes("%PDF-")
    ) {
      return NextResponse.json(
        {
          error: "Invalid PDF document.",
        },
        { status: 400 }
      );
    }

    // Create an isolated writable temporary directory
    tempDir = await mkdtemp(
      path.join(
        os.tmpdir(),
        "pdfmachine-word-"
      )
    );

    const inputPath = path.join(
      tempDir,
      "input.pdf"
    );

    const outputPath = path.join(
      tempDir,
      "output.docx"
    );

    await writeFile(inputPath, buffer);

    // Apply mode-specific page limits
    const pageLimit =
      mode === "ocr"
        ? MAX_OCR_PAGES
        : MAX_PAGES;

    // Validate the document before conversion
    try {
      await execFilePromise(
        "python3",
        [
          "-c",
          VALIDATE_PDF,
          inputPath,
          mode,
          String(pageLimit),
        ],
        {
          timeout: 30000,
          maxBuffer: 1024 * 1024,
        }
      );

    } catch (error) {
      if (error.code === 2) {
        return NextResponse.json(
          {
            error:
              "Invalid or password-protected PDF. Please upload an unlocked PDF.",
          },
          { status: 400 }
        );
      }

      if (error.code === 3) {
        return NextResponse.json(
          {
            error:
              `This conversion mode supports a maximum of ${pageLimit} pages.`,
          },
          { status: 400 }
        );
      }

      if (error.code === 4) {
        return NextResponse.json(
          {
            error:
              "This PDF does not contain selectable text. Please use Scanned PDF to Word (OCR).",
          },
          { status: 422 }
        );
      }

      throw error;
    }

    const scriptPath = path.join(
      process.cwd(),
      "scripts",
      "pdf2word.py"
    );

    // Allow additional processing time for OCR
    const conversionTimeout =
      mode === "ocr"
        ? 240000
        : 180000;

    console.info(
      `[PDF to Word] Starting ${mode} conversion.`
    );

    // Execute the local converter without a shell
    try {
      await execFilePromise(
        "python3",
        [
          scriptPath,
          inputPath,
          outputPath,
          mode,
        ],
        {
          timeout: conversionTimeout,

          maxBuffer: 4 * 1024 * 1024,

          env: {
            ...process.env,
            OMP_THREAD_LIMIT: "1",
            OPENBLAS_NUM_THREADS: "1",
            MKL_NUM_THREADS: "1",
          },
        }
      );

    } catch (error) {
      if (error.code === 2) {
        return NextResponse.json(
          {
            error:
              mode === "ocr"
                ? "OCR could not recognize readable text in this PDF."
                : "The selected PDF could not be converted.",
          },
          { status: 422 }
        );
      }

      if (
        error.code === 3 ||
        error.killed ||
        error.signal === "SIGTERM"
      ) {
        return NextResponse.json(
          {
            error:
              "Conversion timed out. Please try a smaller document.",
          },
          { status: 504 }
        );
      }

      throw error;
    }

    // Validate the generated Word document
    const outputInfo = await stat(
      outputPath
    );

    if (outputInfo.size === 0) {
      throw new Error(
        "Empty Word document."
      );
    }

    // Enforce the output size limit
    if (outputInfo.size > MAX_OUTPUT_SIZE) {
      return NextResponse.json(
        {
          error:
            "The generated Word document exceeds the output size limit.",
        },
        { status: 413 }
      );
    }

    const finalBuffer = await readFile(
      outputPath
    );

    // Verify the DOCX ZIP file signature
    if (
      finalBuffer.length < 4 ||
      finalBuffer[0] !== 0x50 ||
      finalBuffer[1] !== 0x4b ||
      finalBuffer[2] !== 0x03 ||
      finalBuffer[3] !== 0x04
    ) {
      throw new Error(
        "Invalid Word document."
      );
    }

    const downloadName = getDownloadName(
      file.name
    );

    console.info(
      `[PDF to Word] ${mode} conversion successful.`
    );

    // Return the generated Word document
    return new NextResponse(finalBuffer, {
      status: 200,

      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",

        "Content-Disposition":
          `attachment; filename="${downloadName}"`,

        "Cache-Control": "no-store",

        "X-Conversion-Mode": mode,

        "X-Conversion-Method":
          mode === "ocr"
            ? "tesseract"
            : "pdf2docx",
      },
    });

  } catch (error) {
    console.error(
      "[PDF to Word] Conversion failed:",
      error.code || error.name
    );

    if (
      error.killed ||
      error.signal === "SIGTERM"
    ) {
      return NextResponse.json(
        {
          error:
            "Conversion timed out. Please try a smaller PDF.",
        },
        { status: 504 }
      );
    }

    return NextResponse.json(
      {
        error:
          "Unable to convert this PDF. Please try another document.",
      },
      { status: 500 }
    );

  } finally {

    // Remove all temporary processing files
    if (tempDir) {
      try {
        await rm(tempDir, {
          recursive: true,
          force: true,
        });

      } catch {
        console.error(
          "[PDF to Word] Temporary cleanup failed."
        );
      }
    }

    // Release the conversion slot
    activeConversions -= 1;
  }
}
