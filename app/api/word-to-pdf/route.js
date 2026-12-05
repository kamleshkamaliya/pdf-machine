
import { NextResponse } from "next/server";
import path from "path";
import os from "os";
import fs from "fs/promises";
import { execFile } from "child_process";
import { promisify } from "util";
import { pathToFileURL } from "url";

export const runtime = "nodejs";

const execFilePromise = promisify(execFile);
const MAX_FILE_SIZE = 50 * 1024 * 1024;

export async function POST(req) {
  let tempDir;

  try {
    const formData = await req.formData();
    const file = formData.get("file");

    // Validate the uploaded file
    if (
      !file ||
      typeof file === "string" ||
      typeof file.arrayBuffer !== "function" ||
      file.size === 0
    ) {
      return NextResponse.json(
        { error: "No valid file uploaded." },
        { status: 400 }
      );
    }

    // Validate the file extension
    const extension = path.extname(file.name).toLowerCase();

    if (![".doc", ".docx"].includes(extension)) {
      return NextResponse.json(
        { error: "Only DOC and DOCX files are allowed." },
        { status: 400 }
      );
    }

    // Validate the upload size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File size must not exceed 50 MB." },
        { status: 413 }
      );
    }

    // Create an isolated temporary directory
    tempDir = await fs.mkdtemp(
      path.join(os.tmpdir(), "pdfmachine-word-")
    );

    const inputPath = path.join(
      tempDir,
      `input${extension}`
    );

    const outputPath = path.join(tempDir, "input.pdf");

    // Create an isolated LibreOffice profile
    const profilePath = path.join(tempDir, "lo-profile");
    const profileUrl = pathToFileURL(profilePath).href;

    // Save the uploaded document
    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(inputPath, buffer);

    // Convert the document using LibreOffice
    await execFilePromise(
      "soffice",
      [
        `-env:UserInstallation=${profileUrl}`,
        "--headless",
        "--convert-to",
        "pdf",
        "--outdir",
        tempDir,
        inputPath,
      ],
      {
        timeout: 120000,
        maxBuffer: 2 * 1024 * 1024,
      }
    );

    // Read and validate the converted PDF
    const pdfBuffer = await fs.readFile(outputPath);

    if (
      pdfBuffer.length === 0 ||
      !pdfBuffer.subarray(0, 5).equals(Buffer.from("%PDF-"))
    ) {
      throw new Error("Invalid PDF output.");
    }

    // Generate a safe download filename
    const safeName = path
      .basename(file.name, path.extname(file.name))
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .slice(0, 100);

    const pdfFileName = `${safeName || "converted"}.pdf`;

    console.info("[Word to PDF] Conversion successful.");

    // Return the converted PDF
    return new NextResponse(pdfBuffer, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition":
          `attachment; filename="${pdfFileName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error(
      "[Word to PDF] Conversion failed:",
      error.code || error.name
    );

    return NextResponse.json(
      { error: "Word to PDF conversion failed." },
      { status: 500 }
    );
  } finally {
    // Always remove temporary files
    if (tempDir) {
      try {
        await fs.rm(tempDir, {
          recursive: true,
          force: true,
        });
      } catch {
        console.error("[Word to PDF] Cleanup failed.");
      }
    }
  }
}
