import { NextResponse } from 'next/server';
import { writeFile, readFile, mkdtemp, rm } from 'fs/promises';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import os from 'os';

export const runtime = 'nodejs';

const execFilePromise = promisify(execFile);
const MAX_FILES = 20;
const MAX_TOTAL_SIZE = 50 * 1024 * 1024;

const options = {
  timeout: 60000,
  maxBuffer: 2 * 1024 * 1024,
};

export async function POST(req) {
  let tempDir;

  try {
    const formData = await req.formData();
    const files = formData.getAll('files');

    // Validate file count
    if (files.length < 2 || files.length > MAX_FILES) {
      return NextResponse.json(
        { error: 'Please upload between 2 and 20 PDF files.' },
        { status: 400 }
      );
    }

    // Validate uploaded files
    if (files.some(file =>
      typeof file === 'string' ||
      typeof file.arrayBuffer !== 'function' ||
      file.size === 0 ||
      !file.name.toLowerCase().endsWith('.pdf')
    )) {
      return NextResponse.json(
        { error: 'Only valid PDF files are allowed.' },
        { status: 400 }
      );
    }

    // Validate total upload size
    const totalSize = files.reduce(
      (total, file) => total + file.size, 0
    );

    if (totalSize > MAX_TOTAL_SIZE) {
      return NextResponse.json(
        { error: 'Total file size must not exceed 50 MB.' },
        { status: 413 }
      );
    }

    // Create an isolated temporary directory
    tempDir = await mkdtemp(
      path.join(os.tmpdir(), 'pdfmachine-merge-')
    );

    const inputPaths = [];

    // Save and validate PDF files
    for (let i = 0; i < files.length; i++) {
      const buffer = Buffer.from(
        await files[i].arrayBuffer()
      );

      if (!buffer.subarray(0, 1024).includes('%PDF-')) {
        return NextResponse.json(
          { error: 'Invalid PDF file.' },
          { status: 400 }
        );
      }

      const filePath = path.join(tempDir, `input_${i}.pdf`);
      await writeFile(filePath, buffer);
      inputPaths.push(filePath);
    }

    const outputPath = path.join(tempDir, 'merged.pdf');
    let engine = 'pdfcpu';

    try {
      // Use PDFCPU as the primary engine
      await execFilePromise(
        'pdfcpu',
        ['merge', outputPath, ...inputPaths],
        options
      );
    } catch (error) {
      // Use QPDF for PDF validation errors
      if (!/validation error|read and validate/i.test(
        String(error.stderr || '')
      )) {
        throw error;
      }

      console.warn('[Merge] Trying QPDF fallback');

      await rm(outputPath, { force: true });

      const pageArgs = inputPaths.flatMap(
        filePath => [filePath, '1-z']
      );

      await execFilePromise(
        'qpdf',
        ['--empty', '--pages', ...pageArgs, '--', outputPath],
        options
      );

      engine = 'qpdf';
    }

    // Read the merged PDF
    const outputBuffer = await readFile(outputPath);

    if (outputBuffer.length === 0) {
      throw new Error('Merged PDF is empty.');
    }

    console.info(`[Merge] Success using ${engine}`);

    return new NextResponse(outputBuffer, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="merged-document.pdf"',
        'Cache-Control': 'no-store',
        'X-Merge-Engine': engine,
      },
    });
  } catch (error) {
    console.error('[Merge] Failed:', error.code || error.name);

    return NextResponse.json(
      { error: 'Merge failed. Please check your PDF files.' },
      { status: 500 }
    );
  } finally {
    // Remove temporary files
    if (tempDir) {
      try {
        await rm(tempDir, {
          recursive: true,
          force: true,
        });
      } catch {
        console.error('[Merge] Cleanup failed.');
      }
    }
  }
}
