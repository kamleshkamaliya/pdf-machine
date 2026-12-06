
import { NextResponse } from "next/server";

import {
  writeFile,
  readFile,
  mkdtemp,
  stat,
  rm,
} from "fs/promises";

import path from "path";
import os from "os";
import { execFile } from "child_process";
import { promisify } from "util";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 180;

const execFilePromise = promisify(execFile);

const MAX_FILE_SIZE = 50 * 1024 * 1024;
const MAX_OUTPUT_SIZE = 100 * 1024 * 1024;

let activeRequests = 0;

// Generate a safe download filename
function getDownloadName(filename) {
  const safeName = filename
    .replace(/\.pdf$/i, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/^\.+/, "")
    .slice(0, 120);

  return `Unlocked-${safeName || "document"}.pdf`;
}

// Execute QPDF with resource limits
async function runQpdf(args) {
  return execFilePromise("qpdf", args, {
    timeout: 60000,
    maxBuffer: 2 * 1024 * 1024,
  });
}

export async function POST(req) {
  let tempDir;

  // Limit simultaneous unlock requests
  if (activeRequests >= 2) {
    return NextResponse.json(
      {
        error: "The server is busy. Please try again.",
      },
      { status: 429 }
    );
  }

  activeRequests += 1;

  try {
    const data = await req.formData();

    const file = data.get("file");
    const password = data.get("password");

    // Validate the uploaded PDF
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

    // Validate the supplied password without trimming spaces
    if (
      typeof password !== "string" ||
      password.length === 0 ||
      password.length > 256 ||
      /[\r\n\0]/.test(password)
    ) {
      return NextResponse.json(
        {
          error: "Please enter a valid PDF password.",
        },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(
      await file.arrayBuffer()
    );

    // Validate the PDF signature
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
      path.join(os.tmpdir(), "pdfmachine-unlock-")
    );

    const inputPath = path.join(
      tempDir,
      "input.pdf"
    );

    const outputPath = path.join(
      tempDir,
      "output.pdf"
    );

    const passwordPath = path.join(
      tempDir,
      "password.txt"
    );

    await writeFile(inputPath, buffer, {
      mode: 0o600,
    });

    // Keep the password out of command-line arguments
    await writeFile(
      passwordPath,
      password,
      {
        encoding: "utf8",
        mode: 0o600,
      }
    );

    // Verify that the supplied password is correct
    let passwordStatus = 0;

    try {
      await runQpdf([
        `--password-file=${passwordPath}`,
        "--requires-password",
        inputPath,
      ]);

    } catch (error) {
      if (
        error.code === 2 ||
        error.code === 3
      ) {
        passwordStatus = error.code;
      } else {
        throw error;
      }
    }

    if (passwordStatus === 2) {
      return NextResponse.json(
        {
          error: "This PDF is already unlocked.",
        },
        { status: 400 }
      );
    }

    if (passwordStatus !== 3) {
      return NextResponse.json(
        {
          error: "Incorrect PDF password.",
        },
        { status: 400 }
      );
    }

    // Decrypt the PDF using the verified password
    try {
      await runQpdf([
        `--password-file=${passwordPath}`,
        "--decrypt",
        inputPath,
        outputPath,
      ]);

    } catch (error) {
      // QPDF exit code 3 indicates structural warnings
      if (error.code !== 3) {
        throw error;
      }

      console.warn(
        "[Unlock PDF] QPDF completed with warnings."
      );
    }

    // Validate the generated PDF size
    const outputInfo = await stat(
      outputPath
    );

    if (outputInfo.size === 0) {
      throw new Error("Empty output PDF.");
    }

    if (outputInfo.size > MAX_OUTPUT_SIZE) {
      return NextResponse.json(
        {
          error: "The output PDF exceeds the size limit.",
        },
        { status: 413 }
      );
    }

    // Verify that the output is not encrypted
    let isUnlocked = false;

    try {
      await runQpdf([
        "--is-encrypted",
        outputPath,
      ]);

    } catch (error) {
      if (error.code === 2) {
        isUnlocked = true;
      } else {
        throw error;
      }
    }

    if (!isUnlocked) {
      throw new Error(
        "Output PDF remains encrypted."
      );
    }

    // Verify that the output PDF can be parsed
    try {
      await runQpdf([
        "--check",
        outputPath,
      ]);

    } catch (error) {
      if (error.code !== 3) {
        throw error;
      }
    }

    const outputBuffer = await readFile(
      outputPath
    );

    if (
      !outputBuffer
        .subarray(0, 1024)
        .includes("%PDF-")
    ) {
      throw new Error("Invalid output PDF.");
    }

    console.info(
      "[Unlock PDF] PDF unlocked successfully."
    );

    // Return the unlocked document
    return new NextResponse(outputBuffer, {
      status: 200,

      headers: {
        "Content-Type": "application/pdf",

        "Content-Disposition":
          `attachment; filename="${getDownloadName(file.name)}"`,

        "Cache-Control": "no-store",
      },
    });

  } catch (error) {
    // Avoid logging passwords or document contents
    console.error(
      "[Unlock PDF] Processing failed:",
      error.code || error.name
    );

    if (
      error.killed ||
      error.signal === "SIGTERM"
    ) {
      return NextResponse.json(
        {
          error:
            "Processing timed out. Please try a smaller PDF.",
        },
        { status: 504 }
      );
    }

    return NextResponse.json(
      {
        error:
          "Unable to unlock this PDF. Please check the document and password.",
      },
      { status: 500 }
    );

  } finally {
    // Remove temporary PDFs and password files
    if (tempDir) {
      try {
        await rm(tempDir, {
          recursive: true,
          force: true,
        });

      } catch {
        console.error(
          "[Unlock PDF] Temporary cleanup failed."
        );
      }
    }

    // Release the processing slot
    activeRequests -= 1;
  }
}
