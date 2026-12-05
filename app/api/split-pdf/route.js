
import { NextResponse } from 'next/server';
import {
  writeFile,
  readFile,
  mkdir,
  mkdtemp,
  rm,
  readdir,
  stat,
} from 'fs/promises';
import path from 'path';
import os from 'os';
import { execFile } from 'child_process';
import { promisify } from 'util';
import JSZip from 'jszip';

export const runtime = 'nodejs';
export const maxDuration = 300;
export const dynamic = 'force-dynamic';

const execFilePromise = promisify(execFile);

const MAX_FILE_SIZE = 50 * 1024 * 1024;
const MAX_OUTPUT_SIZE = 100 * 1024 * 1024;

export async function POST(req) {
  let tempDir;

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    const mode = formData.get('mode');
    const range = String(formData.get('range') || '').trim();

    // Validate the uploaded file
    if (
      !file ||
      typeof file === 'string' ||
      typeof file.arrayBuffer !== 'function' ||
      file.size === 0 ||
      !file.name.toLowerCase().endsWith('.pdf')
    ) {
      return NextResponse.json(
        { error: 'Please upload a valid PDF file.' },
        { status: 400 }
      );
    }

    // Validate the file size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: 'File size must not exceed 50 MB.' },
        { status: 413 }
      );
    }

    // Validate the split mode
    if (!['all', 'range'].includes(mode)) {
      return NextResponse.json(
        { error: 'Invalid split mode.' },
        { status: 400 }
      );
    }

    // Validate the page range
    if (
      mode === 'range' &&
      !/^[1-9]\d{0,5}(-[1-9]\d{0,5})?$/.test(range)
    ) {
      return NextResponse.json(
        { error: 'Please enter a valid page range.' },
        { status: 400 }
      );
    }

    // Create an isolated temporary directory
    tempDir = await mkdtemp(
      path.join(os.tmpdir(), 'pdfmachine-split-')
    );

    const outputDir = path.join(tempDir, 'output');
    const inputPath = path.join(tempDir, 'input.pdf');

    const scriptPath = path.join(
      process.cwd(),
      'scripts',
      'split_pdf.py'
    );

    await mkdir(outputDir);

    // Save and validate the uploaded PDF
    const buffer = Buffer.from(await file.arrayBuffer());

    if (!buffer.subarray(0, 1024).includes('%PDF-')) {
      return NextResponse.json(
        { error: 'Invalid PDF file.' },
        { status: 400 }
      );
    }

    await writeFile(inputPath, buffer);

    // Execute the Python engine securely
    await execFilePromise(
      'python3',
      [
        scriptPath,
        inputPath,
        outputDir,
        mode,
        range,
      ],
      {
        timeout: 120000,
        maxBuffer: 2 * 1024 * 1024,
      }
    );

    // Find generated PDF files
    const files = (await readdir(outputDir))
      .filter(name => name.endsWith('.pdf'))
      .sort((a, b) =>
        a.localeCompare(b, undefined, { numeric: true })
      );

    if (files.length === 0) {
      throw new Error('No PDF files generated.');
    }

    // Validate the total output size
    let totalSize = 0;

    for (const name of files) {
      const info = await stat(path.join(outputDir, name));
      totalSize += info.size;
    }

    if (totalSize > MAX_OUTPUT_SIZE) {
      return NextResponse.json(
        { error: 'Generated files exceed the output limit.' },
        { status: 413 }
      );
    }

    // Create the ZIP archive
    const zip = new JSZip();

    for (const name of files) {
      const content = await readFile(
        path.join(outputDir, name)
      );

      zip.file(name, content);
    }

    const zipBuffer = await zip.generateAsync({
      type: 'nodebuffer',
      compression: 'STORE',
    });

    console.info('[Split PDF] Processing successful.');

    // Return the ZIP archive
    return new NextResponse(zipBuffer, {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition':
          'attachment; filename="split_documents.zip"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    if (error.code === 2) {
      return NextResponse.json(
        {
          error: 'Invalid page range, protected PDF, or processing limit exceeded.',
        },
        { status: 400 }
      );
    }

    console.error(
      '[Split PDF] Processing failed:',
      error.code || error.name
    );

    return NextResponse.json(
      { error: 'PDF splitting failed.' },
      { status: 500 }
    );
  } finally {
    // Always remove temporary files
    if (tempDir) {
      try {
        await rm(tempDir, {
          recursive: true,
          force: true,
        });
      } catch {
        console.error('[Split PDF] Cleanup failed.');
      }
    }
  }
}
