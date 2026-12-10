
"use client";

import { useState, useEffect, useRef } from "react";

import {
  FileText,
  UploadCloud,
  Loader2,
  Download,
  CheckCircle,
  AlertCircle,
  Shield,
  Zap,
  FileType,
  ChevronDown,
  X,
  FileSearch,
  Sparkles,
  ScanText,
  Info,
} from "lucide-react";

const MAX_FILE_SIZE = 50 * 1024 * 1024;

const MODES = [
  {
    id: "standard",
    title: "Standard Conversion",
    description:
      "Convert text-based PDFs into editable Word documents.",
    details: "Free · Local processing · Up to 100 pages",
    icon: FileText,
    available: true,
  },
  {
    id: "premium",
    title: "High Quality Conversion",
    description:
      "Advanced conversion for complex layouts and formatting.",
    details: "Coming soon",
    icon: Sparkles,
    available: false,
  },
  {
    id: "ocr",
    title: "Scanned PDF to Word",
    description:
      "Recognize text in scanned documents using OCR.",
    details: "Free · English OCR · Up to 10 pages",
    icon: ScanText,
    available: true,
  },
];

// Format the selected document size
function formatBytes(bytes) {
  if (!bytes) return "0 KB";

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(2)} KB`;
  }

  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

// Render an expandable FAQ item
function FaqItem({ question, answer }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="border-b border-slate-100 last:border-0">

      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
      >

        <span className="font-bold text-slate-800">
          {question}
        </span>

        <ChevronDown
          className={`w-5 h-5 shrink-0 transition-transform ${
            isOpen
              ? "rotate-180 text-[#ff3b1d]"
              : "text-slate-400"
          }`}
        />

      </button>

      {isOpen && (
        <p className="text-sm text-slate-500 leading-relaxed pb-5">
          {answer}
        </p>
      )}

    </div>
  );
}

export default function PdfToWordClient() {
  const [file, setFile] = useState(null);
  const [mode, setMode] = useState("standard");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [result, setResult] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  const busyRef = useRef(false);

  const downloadUrl = result?.url;

  // Release unused download URLs
  useEffect(() => {
    return () => {
      if (downloadUrl) {
        URL.revokeObjectURL(downloadUrl);
      }
    };
  }, [downloadUrl]);

  // Validate the selected PDF document
  const handleFileChange = (selectedFile) => {
    if (!selectedFile || busyRef.current) return;

    setError("");
    setResult(null);
    setFile(null);

    if (!selectedFile.name.toLowerCase().endsWith(".pdf")) {
      setError("Please upload a valid PDF file.");
      return;
    }

    if (selectedFile.size === 0) {
      setError("The selected PDF is empty.");
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setError("File size must not exceed 50 MB.");
      return;
    }

    setFile(selectedFile);
  };

  // Reset the current conversion
  const resetAll = () => {
    if (busyRef.current) return;

    setFile(null);
    setResult(null);
    setError("");
    setMode("standard");
  };

  // Switch conversion modes
  const changeMode = (selectedMode) => {
    if (busyRef.current) return;

    if (
      !MODES.some(
        (item) =>
          item.id === selectedMode &&
          item.available
      )
    ) {
      return;
    }

    setMode(selectedMode);
    setError("");
    setResult(null);
  };

  // Submit the PDF to the conversion API
  const handleConvert = async () => {
    if (!file || busyRef.current) return;

    if (!["standard", "ocr"].includes(mode)) {
      setError("This conversion mode is not available.");
      return;
    }

    busyRef.current = true;

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const formData = new FormData();

      formData.append("file", file);
      formData.append("mode", mode);

      const response = await fetch(
        "/api/pdf-to-word",
        {
          method: "POST",
          body: formData,
        }
      );

      if (!response.ok) {
        const data = await response
          .json()
          .catch(() => null);

        throw new Error(
          data?.error || "PDF conversion failed."
        );
      }

      // Verify the response document type
      const contentType =
        response.headers.get("Content-Type") || "";

      if (
        !contentType.includes(
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        )
      ) {
        throw new Error(
          "The server returned an invalid Word document."
        );
      }

      const blob = await response.blob();

      if (blob.size === 0) {
        throw new Error(
          "The generated Word document is empty."
        );
      }

      const method =
        response.headers.get(
          "X-Conversion-Method"
        ) || "unknown";

      const actualMode =
        response.headers.get(
          "X-Conversion-Mode"
        ) || mode;

      setResult({
        url: URL.createObjectURL(blob),

        filename:
          file.name.replace(/\.pdf$/i, "") +
          ".docx",

        originalSize: file.size,
        outputSize: blob.size,
        method,
        mode: actualMode,
      });

    } catch (err) {
      setError(
        err.message ||
          "Failed to convert PDF. Please try again."
      );

    } finally {
      setLoading(false);
      busyRef.current = false;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900">

      {/* Main converter section */}
      <section className="bg-white border-b border-slate-200">

        <div className="max-w-5xl mx-auto px-4 py-16 sm:py-24 text-center">

          <h1 className="text-4xl sm:text-5xl font-extrabold mb-6 tracking-tight text-slate-900">
            Free PDF to Word Converter
          </h1>

          <p className="text-lg text-slate-600 max-w-2xl mx-auto mb-10 leading-relaxed">
            Convert PDF files into editable Word documents.
            Choose standard conversion or OCR for scanned PDFs.
          </p>

          {/* Main conversion card */}
          <div className="max-w-2xl mx-auto bg-white rounded-[2.5rem] shadow-xl border border-slate-100">

            <div className="p-5 md:p-8">

              {!result && (
                <div className="space-y-6">

                  {/* PDF upload area */}
                  {!file ? (
                    <label
                      onDragOver={(event) => {
                        event.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() =>
                        setIsDragging(false)
                      }
                      onDrop={(event) => {
                        event.preventDefault();
                        setIsDragging(false);

                        handleFileChange(
                          event.dataTransfer.files[0]
                        );
                      }}
                      className={`relative flex flex-col items-center justify-center w-full h-64 border-2 border-dashed rounded-[2rem] transition-all cursor-pointer group ${
                        isDragging
                          ? "border-[#ff3b1d] bg-orange-50"
                          : "border-slate-200 bg-slate-50/50 hover:bg-orange-50/30 hover:border-[#ff3b1d]"
                      }`}
                    >

                      <div className="p-5 bg-white rounded-2xl shadow-sm mb-5 text-[#ff3b1d] group-hover:scale-110 transition-transform">
                        <UploadCloud size={42} />
                      </div>

                      <p className="text-xl font-bold text-slate-800 mb-2">
                        Upload PDF File
                      </p>

                      <p className="text-sm text-slate-500">
                        Drag & drop or click to browse
                      </p>

                      <p className="text-xs text-slate-400 mt-3">
                        Maximum file size: 50 MB
                      </p>

                      <input
                        type="file"
                        accept=".pdf,application/pdf"
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        onChange={(event) => {
                          handleFileChange(
                            event.target.files?.[0]
                          );

                          event.target.value = "";
                        }}
                      />

                    </label>
                  ) : (
                    <div className="flex items-center gap-3 p-4 md:p-5 bg-orange-50/50 rounded-2xl border border-orange-100 text-left">

                      <div className="p-3 bg-white text-[#ff3b1d] rounded-xl shadow-sm shrink-0">
                        <FileSearch size={28} />
                      </div>

                      <div className="flex-1 min-w-0">

                        <p className="font-bold text-slate-900 truncate">
                          {file.name}
                        </p>

                        <p className="text-sm text-slate-500 mt-1">
                          {formatBytes(file.size)}
                        </p>

                      </div>

                      <button
                        onClick={resetAll}
                        disabled={loading}
                        aria-label="Remove PDF file"
                        className="p-2 text-slate-400 hover:text-red-500 disabled:opacity-50 cursor-pointer"
                      >
                        <X size={22} />
                      </button>

                    </div>
                  )}

                  {/* Conversion mode selection */}
                  <div className="text-left">

                    <h2 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-4">
                      Conversion Mode
                    </h2>

                    <div className="space-y-3">

                      {MODES.map((item) => {
                        const ModeIcon = item.icon;

                        const selected =
                          mode === item.id;

                        return (
                          <button
                            key={item.id}
                            disabled={
                              loading ||
                              !item.available
                            }
                            aria-pressed={selected}
                            onClick={() =>
                              changeMode(item.id)
                            }
                            className={`w-full flex items-start gap-3 p-4 rounded-2xl border-2 text-left transition-all ${
                              !item.available
                                ? "bg-slate-50 border-slate-100 opacity-60 cursor-not-allowed"
                                : selected
                                  ? "border-[#ff3b1d] bg-orange-50 cursor-pointer"
                                  : "border-slate-100 hover:bg-slate-50 cursor-pointer"
                            }`}
                          >

                            <div className={`p-3 rounded-xl shrink-0 ${
                              selected
                                ? "bg-white text-[#ff3b1d]"
                                : "bg-slate-100 text-slate-500"
                            }`}>

                              <ModeIcon size={24} />

                            </div>

                            <div className="flex-1 min-w-0">

                              <h3 className="font-bold text-sm md:text-base text-slate-900">
                                {item.title}
                              </h3>

                              <p className="text-xs text-slate-500 leading-relaxed mt-1">
                                {item.description}
                              </p>

                              <p className={`text-xs font-semibold mt-2 ${
                                selected
                                  ? "text-[#ff3b1d]"
                                  : "text-slate-500"
                              }`}>
                                {item.details}
                              </p>

                            </div>

                            {selected && (
                              <CheckCircle
                                size={20}
                                className="text-[#ff3b1d] shrink-0 mt-1"
                              />
                            )}

                          </button>
                        );
                      })}

                    </div>

                  </div>

                  {/* Conversion quality notice */}
                  <div className="flex items-start gap-3 p-4 bg-blue-50 border border-blue-100 rounded-xl text-left text-blue-800">

                    <Info
                      size={20}
                      className="shrink-0"
                    />

                    <div>

                      <p className="font-bold text-sm">
                        {mode === "ocr"
                          ? "OCR Conversion Notice"
                          : "Layout Preservation Notice"}
                      </p>

                      <p className="text-xs leading-relaxed mt-1">
                        {mode === "ocr"
                          ? "OCR recognizes English text from scanned pages. Images, tables and original formatting may not be preserved."
                          : "Standard conversion attempts to retain text, images and tables. Complex layouts, fonts and spacing may change."}
                      </p>

                    </div>

                  </div>

                  {/* Error display */}
                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-3 text-left text-sm text-red-600 bg-red-50 p-4 rounded-xl border border-red-100"
                    >
                      <AlertCircle
                        size={20}
                        className="shrink-0"
                      />

                      <p>{error}</p>
                    </div>
                  )}

                  {/* Processing status */}
                  {loading && (
                    <div
                      role="status"
                      className="bg-orange-50 p-5 rounded-2xl"
                    >

                      <Loader2
                        size={32}
                        className="animate-spin text-[#ff3b1d] mx-auto mb-3"
                      />

                      <p className="text-sm font-bold">
                        {mode === "ocr"
                          ? "Recognizing document text..."
                          : "Converting PDF to Word..."}
                      </p>

                      <p className="text-xs text-slate-500 mt-2">
                        Processing time depends on document size and complexity.
                      </p>

                    </div>
                  )}

                  {/* Conversion action */}
                  <button
                    onClick={handleConvert}
                    disabled={!file || loading}
                    className="w-full py-5 bg-[#ff3b1d] hover:bg-[#e6351a] text-white font-bold text-lg rounded-2xl shadow-lg flex items-center justify-center gap-3 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >

                    {loading ? (
                      <>
                        <Loader2
                          className="animate-spin"
                          size={24}
                        />
                        Processing...
                      </>
                    ) : (
                      <>
                        {mode === "ocr"
                          ? "Convert Scanned PDF"
                          : "Convert to Word"}

                        <Zap size={24} />
                      </>
                    )}

                  </button>

                </div>
              )}

              {/* Conversion result */}
              {result && (
                <div className="text-center py-6 space-y-6">

                  <div className="w-24 h-24 mx-auto bg-green-100 text-green-600 rounded-full flex items-center justify-center">
                    <CheckCircle size={48} />
                  </div>

                  <div>

                    <h2 className="text-3xl font-bold text-slate-900">
                      Conversion Successful!
                    </h2>

                    <p className="text-sm text-slate-500 mt-2">
                      Your Word document is ready to download.
                    </p>

                  </div>

                  {/* Output document information */}
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 text-left space-y-4">

                    <div className="flex items-center gap-3">

                      <div className="p-3 rounded-xl bg-blue-100 text-blue-600">
                        <FileType size={28} />
                      </div>

                      <div className="min-w-0">

                        <p className="font-bold truncate">
                          {result.filename}
                        </p>

                        <p className="text-xs text-slate-500 mt-1">
                          Microsoft Word Document
                        </p>

                      </div>

                    </div>

                    <div className="grid grid-cols-2 gap-4 border-t border-slate-200 pt-4">

                      <div>
                        <p className="text-xs text-slate-500">
                          Original PDF
                        </p>

                        <p className="font-bold mt-1">
                          {formatBytes(result.originalSize)}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">
                          Word Document
                        </p>

                        <p className="font-bold mt-1">
                          {formatBytes(result.outputSize)}
                        </p>
                      </div>

                    </div>

                    <div className="border-t border-slate-200 pt-4">

                      <p className="text-xs text-slate-500">
                        Conversion Engine
                      </p>

                      <p className="font-bold mt-1">
                        {result.method === "tesseract"
                          ? "Tesseract OCR"
                          : result.method === "pdf2docx"
                            ? "Standard PDF Conversion"
                            : "Local Conversion"}
                      </p>

                    </div>

                  </div>

                  <p className="text-xs text-slate-500 leading-relaxed">
                    {result.mode === "ocr"
                      ? "Review recognized text for possible OCR errors before using the document."
                      : "Review the document formatting, tables and spacing after opening it in Word."}
                  </p>

                  <a
                    href={result.url}
                    download={result.filename}
                    className="w-full py-4 bg-green-600 hover:bg-green-700 text-white font-bold text-lg rounded-xl shadow-lg flex items-center justify-center gap-3 transition-all"
                  >
                    <Download size={24} />
                    Download Word Document
                  </a>

                  <button
                    onClick={() => {
                      setResult(null);
                      setError("");
                    }}
                    className="w-full py-3 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Try Another Conversion Mode
                  </button>

                  <button
                    onClick={resetAll}
                    className="w-full py-3 bg-slate-100 hover:bg-slate-200 rounded-xl font-bold text-slate-700 cursor-pointer"
                  >
                    Convert Another File
                  </button>

                </div>
              )}

            </div>

          </div>

        </div>

      </section>

      {/* Usage instructions */}
      <section className="py-16 bg-white border-b border-slate-100">

        <div className="max-w-4xl mx-auto px-4">

          <h2 className="text-2xl font-bold text-center mb-10">
            How to Convert PDF to Word Online?
          </h2>

          <div className="grid md:grid-cols-3 gap-8">

            {[
              {
                title: "Upload PDF",
                text: "Select a PDF document up to 50 MB.",
              },
              {
                title: "Choose Conversion",
                text: "Select standard conversion or OCR for scanned documents.",
              },
              {
                title: "Download DOCX",
                text: "Download and review your editable Word document.",
              },
            ].map((step, index) => (
              <div
                key={step.title}
                className="text-center"
              >

                <div className="w-12 h-12 bg-orange-50 rounded-full mx-auto mb-4 flex items-center justify-center text-[#ff3b1d] font-bold">
                  {index + 1}
                </div>

                <h3 className="font-bold mb-2">
                  {step.title}
                </h3>

                <p className="text-sm text-slate-500 leading-relaxed">
                  {step.text}
                </p>

              </div>
            ))}

          </div>

        </div>

      </section>

      {/* Converter features */}
      <section className="py-20 bg-slate-50">

        <div className="max-w-6xl mx-auto px-4">

          <h2 className="text-3xl font-extrabold mb-12 text-center text-[#ff3b1d]">
            Why Choose Our Converter?
          </h2>

          <div className="grid md:grid-cols-3 gap-6">

            {[
              {
                icon: Zap,
                title: "Smart Conversion",
                description:
                  "Convert text-based PDFs while attempting to retain document structure and formatting.",
              },
              {
                icon: Shield,
                title: "Local Processing",
                description:
                  "Standard and OCR modes process files on our server without sending documents to an external conversion API.",
              },
              {
                icon: FileType,
                title: "Editable DOCX Output",
                description:
                  "Download Word documents that can be opened and edited with compatible word processors.",
              },
            ].map((item) => {
              const FeatureIcon = item.icon;

              return (
                <div
                  key={item.title}
                  className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm"
                >

                  <div className="w-16 h-16 rounded-2xl bg-orange-100 text-[#ff3b1d] flex items-center justify-center mb-5">
                    <FeatureIcon size={30} />
                  </div>

                  <h3 className="text-xl font-bold mb-3">
                    {item.title}
                  </h3>

                  <p className="text-sm text-slate-500 leading-relaxed">
                    {item.description}
                  </p>

                </div>
              );
            })}

          </div>

        </div>

      </section>

      {/* Frequently asked questions */}
      <section className="py-20 bg-white border-t border-slate-100">

        <div className="max-w-4xl mx-auto px-4">

          <h2 className="text-3xl font-extrabold mb-10 text-center">
            Frequently Asked Questions
          </h2>

          <div className="bg-white p-6 md:p-10 rounded-3xl border border-slate-100 shadow-sm">

            <FaqItem
              question="Is PDF to Word conversion free?"
              answer="PDFMachine.pro offers free PDF to Word conversion for files up to 50 MB. Standard conversion supports up to 100 pages, while English OCR supports up to 10 pages."
            />

            <FaqItem
              question="Will the Word document look exactly like the PDF?"
              answer="Standard conversion attempts to preserve text, tables and document structure. Complex layouts, fonts and spacing may change. OCR primarily extracts recognized English text."
            />

            <FaqItem
              question="Can I convert scanned PDFs?"
              answer="Yes. Select Scanned PDF to Word to recognize English text from up to 10 scanned pages. OCR accuracy depends on image quality."
            />

            <FaqItem
              question="What happens to my uploaded files?"
              answer="Standard and OCR conversions run on our server. Temporary file cleanup is attempted after processing. Avoid uploading sensitive or confidential documents."
            />

            <FaqItem
              question="When will High Quality Conversion be available?"
              answer="This mode is currently unavailable. It will require an additional conversion service and appropriate configuration."
            />

          </div>

        </div>

      </section>

    </div>
  );
}
