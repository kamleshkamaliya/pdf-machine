
"use client";

import { useState, useEffect, useRef } from "react";
import {
  Upload,
  FileText,
  Download,
  Loader2,
  CheckCircle,
  X,
  Zap,
  ShieldCheck,
  Info,
  AlertTriangle,
  SlidersHorizontal,
  ArrowRight,
  Target,
} from "lucide-react";

const MAX_FILE_SIZE = 50 * 1024 * 1024;

const TARGETS = [
  { value: "0", label: "Automatic" },
  { value: "100", label: "100 KB" },
  { value: "200", label: "200 KB" },
  { value: "500", label: "500 KB" },
  { value: "1024", label: "1 MB" },
];

const MODES = [
  {
    id: "balanced",
    title: "Balanced",
    subtitle: "Recommended",
    description: "Balance image quality and file size.",
    icon: SlidersHorizontal,
  },
  {
    id: "extreme",
    title: "Extreme",
    subtitle: "Maximum Compression",
    description: "Reduce image quality for a potentially smaller file.",
    icon: Zap,
  },
];

// Format file sizes using binary units
function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "0 Bytes";

  const units = ["Bytes", "KB", "MB", "GB"];

  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );

  return (
    Number((bytes / Math.pow(1024, index)).toFixed(2)) +
    " " +
    units[index]
  );
}

export default function CompressPDFHub() {
  const [activeTab, setActiveTab] = useState("standard");
  const [mode, setMode] = useState("balanced");
  const [targetKb, setTargetKb] = useState("0");

  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const busyRef = useRef(false);

  const isStandard = activeTab === "standard";
  const targetBytes = Number(targetKb) * 1024;

  const downloadUrl = result?.url;

  const theme = isStandard
    ? {
        text: "text-blue-600",
        light: "bg-blue-50",
        button: "bg-blue-600 hover:bg-blue-700",
        selected: "border-blue-600 bg-blue-50 text-blue-600",
        hover: "hover:border-blue-500",
      }
    : {
        text: "text-[#FF3B1D]",
        light: "bg-orange-50",
        button: "bg-[#FF3B1D] hover:bg-orange-600",
        selected: "border-[#FF3B1D] bg-orange-50 text-[#FF3B1D]",
        hover: "hover:border-[#FF3B1D]",
      };

  // Release unused download URLs
  useEffect(() => {
    return () => {
      if (downloadUrl) {
        URL.revokeObjectURL(downloadUrl);
      }
    };
  }, [downloadUrl]);

  // Switch compression engines without removing the selected file
  const switchTab = (tab) => {
    if (busyRef.current || activeTab === tab) return;

    setActiveTab(tab);
    setResult(null);
    setError(null);
  };

  // Validate the selected PDF
  const handleFileChange = (event) => {
    const selectedFile = event.target.files?.[0];

    event.target.value = "";

    if (!selectedFile || busyRef.current) return;

    setError(null);
    setResult(null);
    setFile(null);

    if (!selectedFile.name.toLowerCase().endsWith(".pdf")) {
      setError("Please select a valid PDF file.");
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

  // Reset the current document
  const resetAll = () => {
    if (busyRef.current) return;

    setFile(null);
    setResult(null);
    setError(null);
    setMode("balanced");
    setTargetKb("0");
  };

  // Retry compression using the selected document
  const tryAgain = () => {
    if (busyRef.current) return;

    setResult(null);
    setError(null);
  };

  // Submit the document to the compression API
  const handleCompress = async () => {
    if (!file || busyRef.current) return;

    busyRef.current = true;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();

      formData.append("file", file);
      formData.append(
        "mode",
        isStandard ? "low" : mode
      );
      formData.append("targetKb", targetKb);

      const response = await fetch("/api/compress", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);

        throw new Error(
          data?.error || "PDF compression failed."
        );
      }

      const contentType =
        response.headers.get("Content-Type") || "";

      if (!contentType.includes("application/pdf")) {
        throw new Error("The server returned an invalid response.");
      }

      const blob = await response.blob();

      if (blob.size === 0) {
        throw new Error("The server returned an empty PDF.");
      }

      // Never return a larger file
      const originalReturned = blob.size >= file.size;
      const finalBlob = originalReturned ? file : blob;

      const originalSize = file.size;
      const finalSize = finalBlob.size;
      const savedBytes = originalSize - finalSize;

      const savedPercent =
        (savedBytes / originalSize) * 100;

      setResult({
        url: URL.createObjectURL(finalBlob),
        originalSize,
        finalSize,
        savedBytes,
        savedPercent,
        originalReturned,
        targetBytes,
        targetReached:
          targetBytes > 0
            ? finalSize <= targetBytes
            : null,
      });

    } catch (err) {
      setError(
        err.message || "Unable to process PDF. Please try again."
      );
    } finally {
      setLoading(false);
      busyRef.current = false;
    }
  };

  return (
    <>

      <main className="pt-15 pb-20 px-4 md:px-6 min-h-screen bg-slate-50/50 flex flex-col items-center">

        {/* Page heading */}
        <div className="text-center max-w-3xl mb-10">

          <h1 className="text-3xl md:text-5xl font-extrabold text-slate-900 tracking-tight">
            Compress{" "}
            <span className="text-[#FF3B1D]">PDF</span>{" "}
            Hub
          </h1>

          <p className="text-slate-500 mt-3 text-base md:text-lg font-medium">
            Reduce PDF file size with the right balance of quality and compression.
          </p>

        </div>

        {/* Compression engine tabs */}
        <div className="w-full max-w-3xl bg-white p-2 rounded-2xl border border-slate-200 shadow-sm mb-6 grid grid-cols-1 sm:grid-cols-2 gap-2">

          <button
            disabled={loading}
            aria-pressed={!isStandard}
            onClick={() => switchTab("strong")}
            className={`flex items-center justify-center gap-2 px-3 py-4 rounded-xl font-bold text-sm transition-all cursor-pointer disabled:opacity-50 ${
              !isStandard
                ? "bg-orange-50 text-[#FF3B1D] shadow-sm"
                : "text-slate-500 hover:bg-slate-50"
            }`}
          >
            <Zap className="w-5 h-5 shrink-0" />
            Strong Compression
          </button>

          <button
            disabled={loading}
            aria-pressed={isStandard}
            onClick={() => switchTab("standard")}
            className={`flex items-center justify-center gap-2 px-3 py-4 rounded-xl font-bold text-sm transition-all cursor-pointer disabled:opacity-50 ${
              isStandard
                ? "bg-blue-50 text-blue-600 shadow-sm"
                : "text-slate-500 hover:bg-slate-50"
            }`}
          >
            <ShieldCheck className="w-5 h-5 shrink-0" />
            Standard Optimization
          </button>

        </div>

        {/* Main compression card */}
        <div className="w-full max-w-3xl bg-white rounded-[2rem] md:rounded-[2.5rem] p-6 md:p-10 shadow-xl border border-slate-100">

          {/* File upload area */}
          {!file && (
            <label className={`relative h-64 md:h-72 rounded-3xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center cursor-pointer transition-all group ${theme.hover}`}>

              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleFileChange}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />

              <div className={`w-20 h-20 rounded-3xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform ${theme.light} ${theme.text}`}>
                <Upload className="w-10 h-10" />
              </div>

              <h3 className="text-xl md:text-2xl font-bold text-slate-900">
                Select PDF File
              </h3>

              <p className="text-sm text-slate-500 mt-2">
                {isStandard
                  ? "Best for invoices, resumes and text documents"
                  : "Best for image-heavy and scanned PDFs"}
              </p>

              <p className="text-xs text-slate-400 mt-3">
                Maximum file size: 50 MB
              </p>

            </label>
          )}

          {file && !result && (
            <div className="space-y-7">

              {/* Selected file details */}
              <div className="flex items-center justify-between gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-100">

                <div className="flex items-center gap-3 min-w-0">

                  <div className={`w-12 h-12 shrink-0 rounded-xl flex items-center justify-center ${theme.light} ${theme.text}`}>
                    <FileText className="w-6 h-6" />
                  </div>

                  <div className="min-w-0">

                    <p className="font-bold text-slate-800 truncate">
                      {file.name}
                    </p>

                    <p className="text-sm text-slate-500 mt-1">
                      Original size: {formatBytes(file.size)}
                    </p>

                  </div>

                </div>

                <button
                  onClick={resetAll}
                  disabled={loading}
                  aria-label="Remove PDF"
                  className="p-2 text-slate-400 hover:text-red-500 disabled:opacity-40 cursor-pointer"
                >
                  <X className="w-6 h-6" />
                </button>

              </div>

              {/* Standard optimization settings */}
              {isStandard && (
                <div className="bg-blue-50 border border-blue-200 p-5 rounded-2xl flex items-start gap-3">

                  <ShieldCheck className="w-7 h-7 text-blue-600 shrink-0" />

                  <div>

                    <h3 className="font-bold text-blue-900">
                      Lossless Optimization
                    </h3>

                    <p className="text-sm text-blue-700 mt-2 leading-relaxed">
                      Optimize PDF structure without intentionally reducing image quality.
                      Suitable for text-based documents, invoices and resumes.
                    </p>

                    <p className="text-xs text-blue-600 mt-3 font-medium">
                      Powered by QPDF.
                    </p>

                  </div>

                </div>
              )}

              {/* Strong compression settings */}
              {!isStandard && (
                <div>

                  <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-4">
                    Compression Level
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">

                    {MODES.map((item) => {
                      const ModeIcon = item.icon;
                      const selected = mode === item.id;

                      return (
                        <button
                          key={item.id}
                          disabled={loading}
                          aria-pressed={selected}
                          onClick={() => {
                            setMode(item.id);
                            setError(null);
                          }}
                          className={`text-left p-5 rounded-2xl border-2 transition-all cursor-pointer disabled:opacity-50 ${
                            selected
                              ? "border-[#FF3B1D] bg-orange-50"
                              : "border-slate-100 hover:bg-slate-50"
                          }`}
                        >

                          <ModeIcon className={`w-7 h-7 mb-3 ${
                            selected
                              ? "text-[#FF3B1D]"
                              : "text-slate-500"
                          }`} />

                          <p className="font-bold text-slate-900">
                            {item.title}
                          </p>

                          <p className="text-xs font-semibold text-[#FF3B1D] mt-1">
                            {item.subtitle}
                          </p>

                          <p className="text-xs text-slate-500 mt-3 leading-relaxed">
                            {item.description}
                          </p>

                        </button>
                      );
                    })}

                  </div>

                </div>
              )}

              {/* Image quality warning */}
              {!isStandard && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800">

                  <AlertTriangle className="w-5 h-5 shrink-0" />

                  <div>

                    <p className="text-sm font-bold">
                      {mode === "extreme"
                        ? "Extreme Compression Warning"
                        : "Image Quality Notice"}
                    </p>

                    <p className="text-xs leading-relaxed mt-1">
                      {mode === "extreme"
                        ? "Images may become noticeably less sharp. Check your PDF before printing or sharing."
                        : "Embedded images may be resized or recompressed. Existing selectable text is generally retained."}
                    </p>

                  </div>

                </div>
              )}

              {/* Target file size options */}
              <div>

                <div className="flex items-center gap-2 mb-4">

                  <Target className={`w-5 h-5 ${theme.text}`} />

                  <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">
                    Target File Size
                  </h3>

                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">

                  {TARGETS.map((item) => (
                    <button
                      key={item.value}
                      disabled={loading}
                      aria-pressed={targetKb === item.value}
                      onClick={() => {
                        setTargetKb(item.value);
                        setError(null);
                      }}
                      className={`px-2 py-3 rounded-xl border-2 text-xs font-bold cursor-pointer transition-all disabled:opacity-50 ${
                        targetKb === item.value
                          ? theme.selected
                          : "border-slate-100 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}

                </div>

                <p className="text-xs text-slate-500 mt-3 leading-relaxed">
                  Target sizes are best-effort and depend on document contents.
                </p>

                {targetBytes > 0 && file.size <= targetBytes && (
                  <div className="flex items-start gap-2 mt-3 p-3 rounded-xl bg-green-50 text-green-700 text-xs">

                    <CheckCircle className="w-4 h-4 shrink-0" />

                    Your original PDF already meets the selected target size.

                  </div>
                )}

                {isStandard &&
                  targetBytes > 0 &&
                  file.size > targetBytes && (
                    <div className="flex items-start gap-2 mt-3 p-3 rounded-xl bg-blue-50 text-blue-700 text-xs">

                      <Info className="w-4 h-4 shrink-0" />

                      Standard Optimization may not achieve a small target.
                      Try Strong Compression if necessary.

                    </div>
                  )}

              </div>

              {/* Document compatibility notice */}
              <p className="text-xs text-slate-400 leading-relaxed">
                Compression may affect digital signatures and certain advanced PDF features.
                Always keep your original document.
              </p>

              {/* Processing status */}
              {loading && (
                <div
                  role="status"
                  className={`p-6 rounded-2xl text-center ${theme.light}`}
                >

                  <Loader2 className={`w-9 h-9 animate-spin mx-auto mb-3 ${theme.text}`} />

                  <p className="font-bold text-sm text-slate-800">
                    {isStandard
                      ? "Optimizing your PDF..."
                      : "Compressing your PDF..."}
                  </p>

                  <p className="text-xs text-slate-500 mt-2">
                    Processing time depends on the document and selected settings.
                  </p>

                </div>
              )}

              {/* Main processing button */}
              <button
                onClick={handleCompress}
                disabled={loading}
                className={`w-full py-4 rounded-xl text-white font-bold text-lg shadow-lg flex items-center justify-center gap-3 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-wait ${theme.button}`}
              >

                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Processing...
                  </>
                ) : isStandard ? (
                  <>
                    <ShieldCheck className="w-5 h-5" />
                    Optimize Now
                  </>
                ) : (
                  <>
                    <Zap className="w-5 h-5" />
                    Compress Now
                  </>
                )}

              </button>

            </div>
          )}

          {/* Error message */}
          {error && (
            <div
              role="alert"
              className="mt-5 p-4 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-start gap-3"
            >

              <AlertTriangle className="w-5 h-5 shrink-0" />

              <div>

                <p className="text-sm font-bold">
                  Unable to Process PDF
                </p>

                <p className="text-xs mt-1">
                  {error}
                </p>

              </div>

            </div>
          )}

          {/* Compression result */}
          {result && (
            <div className="text-center py-4 space-y-6">

              <div className={`w-20 h-20 rounded-full mx-auto flex items-center justify-center ${
                result.originalReturned
                  ? "bg-blue-50 text-blue-600"
                  : "bg-green-50 text-green-600"
              }`}>

                {result.originalReturned ? (
                  <Info className="w-10 h-10" />
                ) : (
                  <CheckCircle className="w-10 h-10" />
                )}

              </div>

              <div>

                <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900">

                  {result.originalReturned
                    ? "No Further Reduction"
                    : isStandard
                      ? "Optimization Successful!"
                      : "Compression Successful!"}

                </h2>

                <p className="text-sm text-slate-500 mt-2 leading-relaxed">

                  {result.originalReturned
                    ? "Your original PDF has been retained because these settings did not produce a smaller file."
                    : "Your PDF file size has been successfully reduced."}

                </p>

              </div>

              {/* Original and final sizes */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-6 bg-slate-50 border border-slate-200 rounded-2xl">

                <div className="flex-1">

                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Original Size
                  </p>

                  <p className="text-xl md:text-2xl font-bold text-slate-700 mt-2">
                    {formatBytes(result.originalSize)}
                  </p>

                </div>

                <ArrowRight className="w-6 h-6 text-slate-300 rotate-90 sm:rotate-0" />

                <div className="flex-1">

                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Final Size
                  </p>

                  <p className={`text-2xl md:text-3xl font-black mt-2 ${
                    result.originalReturned
                      ? "text-slate-700"
                      : "text-green-600"
                  }`}>
                    {formatBytes(result.finalSize)}
                  </p>

                </div>

              </div>

              {/* Accurate savings statistics */}
              <div className="p-5 border border-slate-200 rounded-2xl">

                <div className="flex items-center justify-between mb-3">

                  <div className="text-left">

                    <p className="text-xs uppercase font-bold text-slate-500">
                      Space Saved
                    </p>

                    <p className="font-bold text-slate-900 mt-1">
                      {formatBytes(result.savedBytes)}
                    </p>

                  </div>

                  <p className={`text-2xl font-extrabold ${
                    result.originalReturned
                      ? "text-slate-600"
                      : "text-green-600"
                  }`}>
                    {result.savedPercent.toFixed(2)}%
                  </p>

                </div>

                <div
                  role="progressbar"
                  aria-label="File size reduction"
                  aria-valuenow={result.savedPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="w-full h-3 bg-slate-100 rounded-full overflow-hidden"
                >

                  <div
                    className="h-full bg-green-500 rounded-full transition-all"
                    style={{
                      width: `${result.savedPercent}%`,
                    }}
                  />

                </div>

              </div>

              {/* Target size result */}
              {result.targetBytes > 0 && (
                <div className={`p-4 rounded-xl border flex items-start gap-3 text-left ${
                  result.targetReached
                    ? "bg-green-50 border-green-200 text-green-700"
                    : "bg-amber-50 border-amber-200 text-amber-800"
                }`}>

                  {result.targetReached ? (
                    <CheckCircle className="w-5 h-5 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 shrink-0" />
                  )}

                  <div>

                    <p className="text-sm font-bold">
                      {result.targetReached
                        ? "Target Size Achieved"
                        : "Target Size Not Reached"}
                    </p>

                    <p className="text-xs mt-1">
                      Requested: {formatBytes(result.targetBytes)}
                      {" · "}
                      Final: {formatBytes(result.finalSize)}
                    </p>

                    {!result.targetReached && (
                      <p className="text-xs mt-2 leading-relaxed">
                        {isStandard
                          ? "Try Strong Compression to potentially achieve a smaller file."
                          : "The selected settings could not achieve the requested size."}
                      </p>
                    )}

                  </div>

                </div>
              )}

              {/* Download result */}
              <a
                href={result.url}
                download={
                  result.originalReturned
                    ? file.name
                    : `${isStandard ? "optimized" : "compressed"}_${file.name}`
                }
                className={`w-full py-4 rounded-xl text-white font-bold text-lg flex items-center justify-center gap-3 shadow-lg transition-all ${theme.button}`}
              >

                <Download className="w-6 h-6" />

                {result.originalReturned
                  ? "Download Original PDF"
                  : isStandard
                    ? "Download Optimized PDF"
                    : "Download Compressed PDF"}

              </a>

              <button
                onClick={tryAgain}
                className="w-full py-3 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Try Different Compression Settings
              </button>

              <button
                onClick={resetAll}
                className={`text-sm font-bold cursor-pointer ${theme.text}`}
              >
                Compress Another PDF
              </button>

            </div>
          )}

        </div>

        {/* Usage instructions */}
        <section className="max-w-4xl w-full mt-20 text-center">

          <h2 className="text-2xl md:text-3xl font-bold text-slate-900 uppercase mb-10">
            How to Compress PDF?
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">

            {[
              {
                title: "Upload PDF",
                text: "Select a PDF document up to 50 MB.",
              },
              {
                title: "Choose Compression",
                text: "Select Standard Optimization or Strong Compression with an optional target size.",
              },
              {
                title: "Download Result",
                text: "Compare actual file sizes and download your PDF.",
              },
            ].map((step, index) => (
              <div key={step.title} className="space-y-3">

                <div className="w-12 h-12 rounded-full mx-auto bg-orange-50 text-[#FF3B1D] font-bold text-xl flex items-center justify-center">
                  {index + 1}
                </div>

                <h3 className="text-sm font-bold uppercase text-slate-800">
                  {step.title}
                </h3>

                <p className="text-sm text-slate-500 leading-relaxed">
                  {step.text}
                </p>

              </div>
            ))}

          </div>

        </section>

        {/* Processing and privacy information */}
        <section className="max-w-4xl w-full mt-16 p-8 md:p-12 text-center bg-white rounded-3xl border border-slate-100">

          <ShieldCheck className="w-10 h-10 mx-auto mb-4 text-[#FF3B1D]" />

          <h2 className="text-2xl font-bold text-slate-900">
            Smart PDF Compression
          </h2>

          <p className="text-sm text-slate-500 max-w-2xl mx-auto mt-4 leading-relaxed">
            PDF Machine processes documents on the server and attempts
            to remove temporary files when processing finishes.
            Results are compared with your original PDF so you never
            receive a larger download.
          </p>

        </section>

        <section className="w-full max-w-4xl mx-auto mt-16 bg-white rounded-3xl p-8 md:p-12 border border-slate-100 shadow-sm space-y-6">
          <h2 className="text-2xl md:text-3xl font-bold text-slate-900">
            Frequently Asked Questions
          </h2>
          <div className="space-y-6 text-slate-600">

            <div>
              <h3 className="font-bold text-slate-900">
                How do I compress a PDF online?
              </h3>
              <p className="mt-2 leading-relaxed">
                Upload a PDF, choose Standard Optimization or Strong Compression, and download the resulting document.
              </p>
            </div>

            <div>
              <h3 className="font-bold text-slate-900">
                What is the maximum file size for PDF compression?
              </h3>
              <p className="mt-2 leading-relaxed">
                PDFMachine.pro accepts PDF files up to 50 MB. Strong Compression supports documents containing up to 500 pages.
              </p>
            </div>

            <div>
              <h3 className="font-bold text-slate-900">
                Can I compress a PDF to 100 KB or 200 KB?
              </h3>
              <p className="mt-2 leading-relaxed">
                The Strong Compression tool offers target sizes of 100 KB, 200 KB, 500 KB, and 1 MB. Reaching the selected size depends on the original document.
              </p>
            </div>

            <div>
              <h3 className="font-bold text-slate-900">
                Does PDF compression reduce quality?
              </h3>
              <p className="mt-2 leading-relaxed">
                Standard Optimization compresses PDF streams without reducing image quality. Strong Compression may reduce embedded image quality to achieve a smaller file.
              </p>
            </div>

            <div>
              <h3 className="font-bold text-slate-900">
                What happens if compression cannot reduce the file size?
              </h3>
              <p className="mt-2 leading-relaxed">
                PDF Machine returns the original PDF when the compressed result is not smaller than the original document.
              </p>
            </div>

          </div>
        </section>


      </main>
    </>
  );
}
