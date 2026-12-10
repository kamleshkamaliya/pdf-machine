
"use client";

import { useState, useEffect, useRef } from 'react';
import {
  FileText,
  Loader2,
  CheckCircle,
  X,
  CloudUpload,
  Scissors,
  Download,
  AlertTriangle,
  Layers,
  Zap,
  ShieldCheck,
  Lock
} from 'lucide-react';

const MAX_FILE_SIZE = 50 * 1024 * 1024;
const MAX_PAGES = 500;

export default function SplitPdfPage() {
  const [file, setFile] = useState(null);
  const [totalPages, setTotalPages] = useState(0);
  const [reading, setReading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState('all');
  const [range, setRange] = useState('');
  const [downloadUrl, setDownloadUrl] = useState(null);
  const [error, setError] = useState(null);

  const busyRef = useRef(false);

  // Release download URLs when they are no longer needed
  useEffect(() => {
    return () => {
      if (downloadUrl) {
        URL.revokeObjectURL(downloadUrl);
      }
    };
  }, [downloadUrl]);

  // Validate the selected page range
  const validateRange = () => {
    if (!range.trim()) {
      return 'Please enter a page number or range.';
    }

    if (!/^[1-9]\d{0,5}(-[1-9]\d{0,5})?$/.test(range.trim())) {
      return 'Enter a valid range, such as 2 or 1-5.';
    }

    const parts = range.trim().split('-').map(Number);
    const start = parts[0];
    const end = parts[parts.length - 1];

    if (start > end) {
      return 'The starting page cannot exceed the ending page.';
    }

    if (start > totalPages || end > totalPages) {
      return `This PDF contains only ${totalPages} page(s). Enter a range between 1 and ${totalPages}.`;
    }

    if (end - start + 1 > MAX_PAGES) {
      return `You can extract up to ${MAX_PAGES} pages at a time.`;
    }

    return null;
  };

  const rangeError =
    mode === 'range' && file ? validateRange() : null;

  const pageLimitError =
    mode === 'all' && totalPages > MAX_PAGES
      ? `This PDF exceeds the ${MAX_PAGES}-page limit. Please use Extract Range.`
      : null;

  // Calculate the number of selected pages
  const getSelectedPages = () => {
    if (mode === 'all') return totalPages;
    if (rangeError || !range.trim()) return 0;

    const parts = range.trim().split('-').map(Number);

    return parts[parts.length - 1] - parts[0] + 1;
  };

  const selectedPages = getSelectedPages();

  const canSplit =
    !!file &&
    totalPages > 0 &&
    !reading &&
    !loading &&
    !rangeError &&
    !pageLimitError;

  // Read the PDF and detect its page count in the browser
  const handleFileChange = async (e) => {
    const selectedFile = e.target.files?.[0];

    e.target.value = '';

    if (!selectedFile || busyRef.current) return;

    setError(null);
    setFile(null);
    setTotalPages(0);
    setDownloadUrl(null);
    setRange('');

    if (!selectedFile.name.toLowerCase().endsWith('.pdf')) {
      setError('Only PDF files are allowed.');
      return;
    }

    if (selectedFile.size === 0) {
      setError('The selected PDF is empty.');
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setError('File size must not exceed 50 MB.');
      return;
    }

    busyRef.current = true;
    setReading(true);

    try {
      const { PDFDocument } = await import('pdf-lib');

      const bytes = await selectedFile.arrayBuffer();
      const pdfDoc = await PDFDocument.load(bytes);
      const pageCount = pdfDoc.getPageCount();

      if (pageCount === 0) {
        throw new Error('The PDF contains no pages.');
      }

      setFile(selectedFile);
      setTotalPages(pageCount);
      setMode('all');

    } catch (err) {
      if (/encrypt|password/i.test(err.message || '')) {
        setError(
          'This PDF is password-protected. Please unlock it before splitting.'
        );
      } else {
        setError(
          'Unable to read this PDF. Please upload a valid PDF document.'
        );
      }
    } finally {
      setReading(false);
      busyRef.current = false;
    }
  };

  // Reset the selected document
  const removeFile = () => {
    if (busyRef.current) return;

    setFile(null);
    setTotalPages(0);
    setDownloadUrl(null);
    setError(null);
    setRange('');
    setMode('all');
  };

  // Submit the PDF to the existing split API
  const handleSplit = async () => {
    if (!canSplit || busyRef.current) return;

    busyRef.current = true;
    setLoading(true);
    setError(null);

    const formData = new FormData();

    formData.append('file', file);
    formData.append('mode', mode);

    if (mode === 'range') {
      formData.append('range', range.trim());
    }

    try {
      const response = await fetch('/api/split-pdf', {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);

        throw new Error(
          data?.error || 'Unable to split the PDF. Please try again.'
        );
      }

      const blob = await response.blob();

      if (blob.size === 0) {
        throw new Error('The server returned an empty file.');
      }

      const url = URL.createObjectURL(blob);

      setDownloadUrl(url);

    } catch (err) {
      setError(err.message || 'Something went wrong.');
    } finally {
      setLoading(false);
      busyRef.current = false;
    }
  };

  return (
    <>


      <div className="pt-15 md:pt-15 pb-20 px-4 md:px-6 relative w-full min-h-screen flex flex-col items-center bg-slate-50/50">

        {/* Header */}
        <div className="text-center mb-10 md:mb-12 max-w-2xl">
          <h1 className="text-3xl md:text-5xl font-bold text-slate-900 tracking-tight leading-tight uppercase">
            Split <span className="text-[#FF3B1D]">PDF.</span>
          </h1>

          <p className="text-slate-500 mt-3 text-base md:text-lg font-medium">
            Separate PDF pages or extract specific ranges instantly.
          </p>
        </div>

        {/* Main upload card */}
        <div className="w-full max-w-3xl bg-white rounded-[2rem] md:rounded-[2.5rem] p-6 md:p-12 shadow-xl border border-slate-100">

          {/* PDF reading state */}
          {reading && (
            <div className="h-64 flex flex-col items-center justify-center">
              <Loader2 className="w-10 h-10 text-[#FF3B1D] animate-spin mb-4" />

              <h3 className="font-bold text-slate-800">
                Reading your PDF...
              </h3>

              <p className="text-sm text-slate-400 mt-2">
                Detecting the total number of pages.
              </p>
            </div>
          )}

          {/* File upload */}
          {!file && !reading && (
            <label className="h-64 md:h-72 rounded-3xl flex flex-col items-center justify-center relative hover:bg-slate-50 transition-all cursor-pointer group border-2 border-dashed border-slate-200">

              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleFileChange}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              />

              <div className="w-16 h-16 bg-orange-50 rounded-2xl flex items-center justify-center mb-4 text-[#FF3B1D] group-hover:scale-110 transition-transform">
                <CloudUpload className="w-8 h-8" />
              </div>

              <h3 className="text-slate-900 font-bold text-lg md:text-xl uppercase group-hover:text-[#FF3B1D]">
                Upload PDF
              </h3>

              <p className="text-slate-400 font-medium text-xs md:text-sm mt-1">
                Click to browse your file
              </p>

              <p className="text-xs text-slate-400 mt-3">
                Maximum file size: 50 MB
              </p>
            </label>
          )}

          {/* PDF split settings */}
          {file && !downloadUrl && (
            <div className="space-y-6 md:space-y-8 animate-in fade-in duration-300">

              {/* File information */}
              <div className="bg-slate-50 p-4 rounded-2xl flex items-center justify-between border border-slate-100">

                <div className="flex items-center gap-3 overflow-hidden">

                  <FileText className="w-6 h-6 text-[#FF3B1D] shrink-0" />

                  <div className="min-w-0">

                    <p className="text-xs md:text-sm font-bold text-slate-700 truncate">
                      {file.name}
                    </p>

                    <p className="text-xs font-semibold text-green-600 mt-1">
                      {totalPages} total {totalPages === 1 ? 'page' : 'pages'} detected
                    </p>

                    <p className="text-xs text-slate-400 mt-1">
                      {(file.size / 1024 / 1024).toFixed(2)} MB
                    </p>

                  </div>
                </div>

                <button
                  onClick={removeFile}
                  disabled={loading}
                  aria-label="Remove PDF"
                  className="p-2 text-slate-400 hover:text-red-500 cursor-pointer disabled:opacity-40"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Split mode selection */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">

                <button
                  disabled={loading}
                  onClick={() => {
                    setMode('all');
                    setError(null);
                  }}
                  className={`p-5 rounded-2xl border-2 font-bold transition-all flex items-center md:flex-col gap-3 cursor-pointer disabled:opacity-50 ${
                    mode === 'all'
                      ? 'border-[#FF3B1D] bg-orange-50 text-[#FF3B1D]'
                      : 'border-slate-100 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Layers className="w-6 h-6 md:w-8 md:h-8" />

                  <span className="text-xs uppercase tracking-wider">
                    Split All Pages
                  </span>

                  <span className="text-xs font-medium opacity-70">
                    {totalPages} separate PDF file(s)
                  </span>

                </button>

                <button
                  disabled={loading}
                  onClick={() => {
                    setMode('range');
                    setError(null);
                  }}
                  className={`p-5 rounded-2xl border-2 font-bold transition-all flex items-center md:flex-col gap-3 cursor-pointer disabled:opacity-50 ${
                    mode === 'range'
                      ? 'border-[#FF3B1D] bg-orange-50 text-[#FF3B1D]'
                      : 'border-slate-100 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Scissors className="w-6 h-6 md:w-8 md:h-8" />

                  <span className="text-xs uppercase tracking-wider">
                    Extract Range
                  </span>

                  <span className="text-xs font-medium opacity-70">
                    Extract selected pages into one PDF
                  </span>

                </button>

              </div>

              {/* Page range input */}
              {mode === 'range' && (
                <div className="animate-in slide-in-from-top-2 duration-300">

                  <label
                    htmlFor="page-range"
                    className="block text-[10px] font-bold text-slate-400 mb-2 uppercase tracking-widest ml-1"
                  >
                    Page Range (1–{totalPages})
                  </label>

                  <input
                    id="page-range"
                    type="text"
                    placeholder={totalPages === 1 ? 'e.g. 1' : `e.g. 1-${Math.min(totalPages, 5)}`}
                    value={range}
                    disabled={loading}
                    aria-invalid={!!rangeError && !!range.trim()}
                    onChange={(e) => {
                      setRange(e.target.value);
                      setError(null);
                    }}
                    className={`w-full p-4 rounded-xl border-2 outline-none font-bold text-slate-800 text-base ${
                      rangeError && range.trim()
                        ? 'border-red-400 bg-red-50 focus:border-red-500'
                        : 'border-slate-100 focus:border-[#FF3B1D]'
                    }`}
                  />

                  <p className="text-xs text-slate-400 mt-2">
                    Enter a single page number or a continuous page range.
                  </p>

                  {rangeError && range.trim() && (
                    <div role="alert" className="flex items-start gap-2 mt-3 text-red-600">

                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />

                      <p className="text-xs font-semibold">
                        {rangeError}
                      </p>

                    </div>
                  )}

                  {!rangeError && (
                    <div className="flex items-center gap-2 mt-3 text-green-600">

                      <CheckCircle className="w-4 h-4" />

                      <p className="text-xs font-semibold">
                        {selectedPages} page(s) selected
                      </p>

                    </div>
                  )}

                </div>
              )}

              {/* Page limit warning */}
              {pageLimitError && (
                <div role="alert" className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl p-4 text-amber-700">

                  <AlertTriangle className="w-5 h-5 shrink-0" />

                  <p className="text-sm font-medium">
                    {pageLimitError}
                  </p>

                </div>
              )}

              {/* Processing summary */}
              {canSplit && (
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 flex items-center justify-between gap-3">

                  <span className="text-xs font-bold text-slate-500 uppercase">
                    Output
                  </span>

                  <span className="text-sm font-semibold text-slate-700 text-right">
                    {mode === 'all'
                      ? `${selectedPages} PDF files in one ZIP`
                      : `1 PDF with ${selectedPages} page(s) in one ZIP`}
                  </span>

                </div>
              )}

              {/* Split action */}
              {loading ? (
                <div className="w-full bg-orange-50 p-6 rounded-2xl text-center">

                  <Loader2 className="w-8 h-8 text-[#FF3B1D] animate-spin mx-auto mb-3" />

                  <p className="text-sm font-bold text-slate-800 uppercase tracking-tight">
                    Splitting PDF...
                  </p>

                </div>
              ) : (
                <button
                  onClick={handleSplit}
                  disabled={!canSplit}
                  className="w-full py-4 bg-[#FF3B1D] hover:bg-orange-600 text-white font-bold rounded-xl shadow-lg active:scale-95 transition-all cursor-pointer uppercase text-sm tracking-wider disabled:bg-slate-300 disabled:cursor-not-allowed disabled:shadow-none disabled:scale-100"
                >
                  Split PDF Now
                </button>
              )}

            </div>
          )}

          {/* Upload and server error messages */}
          {error && (
            <div role="alert" className="mt-5 flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl p-4 text-red-600">

              <AlertTriangle className="w-5 h-5 shrink-0" />

              <div>
                <p className="text-sm font-bold">
                  Unable to process PDF
                </p>

                <p className="text-xs font-medium mt-1">
                  {error}
                </p>
              </div>

            </div>
          )}

          {/* Download result */}
          {downloadUrl && (
            <div className="text-center py-4 animate-in zoom-in duration-300">

              <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />

              <h2 className="text-2xl font-bold text-slate-900 mb-3 uppercase tracking-tight">
                Your ZIP is Ready!
              </h2>

              <p className="text-sm text-slate-500 mb-8">
                Successfully processed {selectedPages} page(s).
              </p>

              <div className="space-y-3">

                <a
                  href={downloadUrl}
                  download="split_files.zip"
                  className="w-full py-4 bg-[#FF3B1D] text-white font-bold rounded-xl flex items-center justify-center gap-3 cursor-pointer uppercase text-sm"
                >
                  <Download className="w-5 h-5" />
                  Download ZIP
                </a>

                <button
                  onClick={removeFile}
                  className="w-full py-3 text-slate-400 hover:text-slate-600 font-bold text-xs cursor-pointer uppercase"
                >
                  Split Another File
                </button>

              </div>
            </div>
          )}

        </div>

        {/* How it works section */}
        <div className="max-w-5xl w-full mt-20 md:mt-24 space-y-20 px-2">

          <section className="text-center">

            <h2 className="text-2xl md:text-3xl font-bold text-slate-900 uppercase mb-12 tracking-tight">
              How to Split PDF Online?
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12">

              {[
                {
                  title: 'Upload Document',
                  description: 'Select your PDF file. The tool automatically detects the total number of pages.'
                },
                {
                  title: 'Select Mode',
                  description: 'Choose Split All Pages or Extract Range to select the exact pages you need.'
                },
                {
                  title: 'Save Files',
                  description: 'Click Split and download your processed PDF files in one organized ZIP folder.'
                }
              ].map((step, index) => (
                <div key={step.title} className="space-y-4">

                  <div className="text-2xl font-bold text-[#FF3B1D] bg-orange-50 w-12 h-12 rounded-full flex items-center justify-center mx-auto border border-orange-100">
                    {index + 1}
                  </div>

                  <h4 className="font-bold text-slate-800 uppercase text-sm">
                    {step.title}
                  </h4>

                  <p className="text-slate-500 text-sm font-medium leading-relaxed">
                    {step.description}
                  </p>

                </div>
              ))}

            </div>

          </section>

          {/* Security and features section */}
          <section className="bg-white rounded-[2rem] md:rounded-[2.5rem] p-8 md:p-16 border border-slate-100 shadow-sm flex flex-col md:flex-row gap-10 items-center">

            <div className="flex-1 space-y-6 text-center md:text-left">

              <h2 className="text-2xl md:text-3xl font-bold text-slate-900 uppercase leading-tight tracking-tight">
                Fast & Private <br />
                <span className="text-[#FF3B1D]">
                  Page Extraction.
                </span>
              </h2>

              <p className="text-slate-500 font-medium text-sm md:text-base leading-relaxed">
                PDF Machine detects your document's page count directly in your browser. Files are uploaded for splitting only when you start processing. Temporary processing files are scheduled for removal when the request finishes.
              </p>

              <div className="flex flex-wrap justify-center md:justify-start gap-3 pt-2">

                <div className="flex items-center gap-2 bg-slate-50 px-4 py-2 rounded-full border border-slate-100">

                  <Zap className="w-4 h-4 text-[#FF3B1D]" />

                  <span className="text-[10px] font-bold uppercase tracking-widest">
                    Fast Processing
                  </span>

                </div>

                <div className="flex items-center gap-2 bg-slate-50 px-4 py-2 rounded-full border border-slate-100">

                  <Lock className="w-4 h-4 text-[#FF3B1D]" />

                  <span className="text-[10px] font-bold uppercase tracking-widest">
                    Private Page Detection
                  </span>

                </div>

              </div>

            </div>

            <div className="flex-1 w-full bg-orange-50/50 rounded-3xl p-8 border border-orange-100 text-center">

              <ShieldCheck className="w-12 h-12 text-[#FF3B1D] mx-auto opacity-30 mb-4" />

              <p className="text-slate-700 text-xs font-bold uppercase tracking-widest italic leading-relaxed">
                Extract the pages you need without unnecessary document conversion.
              </p>

            </div>

          </section>

        <section className="w-full max-w-4xl mx-auto mt-16 bg-white rounded-3xl p-8 md:p-12 border border-slate-100 shadow-sm space-y-6">
          <h2 className="text-2xl md:text-3xl font-bold text-slate-900">
            Frequently Asked Questions
          </h2>
          <div className="space-y-6 text-slate-600">

            <div>
              <h3 className="font-bold text-slate-900">
                How do I split a PDF online?
              </h3>
              <p className="mt-2 leading-relaxed">
                Upload your PDF, choose Split All Pages or Extract Range, click Split PDF Now, and download the resulting ZIP archive.
              </p>
            </div>

            <div>
              <h3 className="font-bold text-slate-900">
                What is the maximum PDF size for splitting?
              </h3>
              <p className="mt-2 leading-relaxed">
                PDFMachine.pro supports PDF uploads up to 50 MB and allows up to 500 pages per splitting operation.
              </p>
            </div>

            <div>
              <h3 className="font-bold text-slate-900">
                Can I extract specific pages from a PDF?
              </h3>
              <p className="mt-2 leading-relaxed">
                Yes. Enter a single page number such as 2 or a continuous page range such as 1-5 using Extract Range.
              </p>
            </div>

            <div>
              <h3 className="font-bold text-slate-900">
                What is the difference between Split All Pages and Extract Range?
              </h3>
              <p className="mt-2 leading-relaxed">
                Split All Pages creates individual PDF files. Extract Range creates one PDF containing the selected pages. Both results are delivered in a ZIP archive.
              </p>
            </div>

            <div>
              <h3 className="font-bold text-slate-900">
                Does PDF Machine process files locally?
              </h3>
              <p className="mt-2 leading-relaxed">
                Page count detection happens in your browser. PDF splitting takes place on the server. Avoid uploading confidential documents.
              </p>
            </div>

          </div>
        </section>


        </div>

      </div>
    </>
  );
}
