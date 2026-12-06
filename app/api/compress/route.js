
import { NextResponse } from 'next/server';
import {
  writeFile,
  readFile,
  mkdtemp,
  rm,
  stat,
} from 'fs/promises';
import path from 'path';
import os from 'os';
import { execFile } from 'child_process';
import { promisify } from 'util';

export const runtime = 'nodejs';
export const maxDuration = 300;
export const dynamic = 'force-dynamic';

const execFilePromise = promisify(execFile);

const MAX_FILE_SIZE = 50 * 1024 * 1024;
const VALID_MODES = ['low', 'balanced', 'extreme'];
const VALID_TARGETS = ['0', '100', '200', '500', '1024'];

export async function POST(req) {
  let tempDir;

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    const mode = formData.get('mode') || 'low';
    const targetKb = formData.get('targetKb') || '0';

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

    // Validate the upload size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: 'File size must not exceed 50 MB.' },
        { status: 413 }
      );
    }

    // Validate the compression mode
    if (!VALID_MODES.includes(mode)) {
      return NextResponse.json(
        { error: 'Invalid compression mode.' },
        { status: 400 }
      );
    }

    // Validate the requested target size
    if (!VALID_TARGETS.includes(targetKb)) {
      return NextResponse.json(
        { error: 'Invalid target file size.' },
        { status: 400 }
      );
    }

    const targetBytes = Number(targetKb) * 1024;

    const originalBuffer = Buffer.from(
      await file.arrayBuffer()
    );

    // Validate the PDF signature
    if (!originalBuffer.subarray(0, 1024).includes('%PDF-')) {
      return NextResponse.json(
        { error: 'Invalid PDF document.' },
        { status: 400 }
      );
    }

    const originalSize = originalBuffer.length;

    // Create an isolated temporary directory
    tempDir = await mkdtemp(
      path.join(os.tmpdir(), 'pdfmachine-compress-')
    );

    const inputPath = path.join(tempDir, 'input.pdf');
    const outputPath = path.join(tempDir, 'compressed.pdf');

    await writeFile(inputPath, originalBuffer);

    if (mode === 'low') {
      // Optimize PDF streams without reducing image quality
      await execFilePromise(
        'qpdf',
        [
          '--stream-data=compress',
          '--object-streams=generate',
          '--recompress-flate',
          inputPath,
          outputPath,
        ],
        {
          timeout: 90000,
          maxBuffer: 2 * 1024 * 1024,
        }
      );

    } else {
      // Optimize embedded images using the Python engine
      const scriptPath = path.join(
        process.cwd(),
        'scripts',
        'compress_pdf.py'
      );

      try {
        await execFilePromise(
          'python3',
          [
            scriptPath,
            inputPath,
            outputPath,
            mode,
            String(targetBytes),
          ],
          {
            timeout: 180000,
            maxBuffer: 2 * 1024 * 1024,
          }
        );
      } catch (error) {
        if (error.code === 2) {
          return NextResponse.json(
            {
              error:
                'Invalid PDF, password-protected file, or page limit exceeded.',
            },
            { status: 400 }
          );
        }

        throw error;
      }
    }

    // Check the generated output size
    const outputInfo = await stat(outputPath);

    if (outputInfo.size === 0) {
      throw new Error('Empty compression output.');
    }

    // Retain the original when compression does not reduce size
    let finalBuffer = originalBuffer;
    let originalReturned = true;

    if (outputInfo.size < originalSize) {
      const candidateBuffer = await readFile(outputPath);

      // Validate the compressed PDF signature
      if (!candidateBuffer.subarray(0, 1024).includes('%PDF-')) {
        throw new Error('Invalid compressed PDF.');
      }

      finalBuffer = candidateBuffer;
      originalReturned = false;
    }

    // Calculate accurate compression statistics
    const finalSize = finalBuffer.length;
    const savedBytes = originalSize - finalSize;

    const savedPercent = (
      (savedBytes / originalSize) * 100
    ).toFixed(2);

    const targetReached =
      targetBytes > 0
        ? finalSize <= targetBytes
        : null;

    const downloadName = originalReturned
      ? 'original.pdf'
      : 'compressed.pdf';

    console.info(
      `[Compress PDF] Mode: ${mode}, Saved: ${savedPercent}%`
    );

    // Return the PDF and compression statistics
    return new NextResponse(finalBuffer, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition':
          `attachment; filename="${downloadName}"`,
        'Cache-Control': 'no-store',
        'X-Compression-Mode': mode,
        'X-Original-Size': String(originalSize),
        'X-Final-Size': String(finalSize),
        'X-Saved-Bytes': String(savedBytes),
        'X-Saved-Percent': savedPercent,
        'X-Original-Returned': String(originalReturned),
        'X-Target-Size': String(targetBytes),
        'X-Target-Reached':
          targetReached === null
            ? 'not-requested'
            : String(targetReached),
      },
    });

  } catch (error) {
    console.error(
      '[Compress PDF] Processing failed:',
      error.code || error.name
    );

    return NextResponse.json(
      {
        error:
          'PDF compression failed. Please check your file and try again.',
      },
      { status: 500 }
    );

  } finally {
    // Always remove temporary processing files
    if (tempDir) {
      try {
        await rm(tempDir, {
          recursive: true,
          force: true,
        });
      } catch {
        console.error(
          '[Compress PDF] Temporary cleanup failed.'
        );
      }
    }
  }
}
