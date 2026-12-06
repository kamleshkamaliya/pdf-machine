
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

const MODES = [
  {
    id: "low",
    title: "Low",
    subtitle: "Maximum Quality",
    description: "Optimize PDF structure without reducing image quality.",
    icon: ShieldCheck,
  },
  {
    id: "balanced",
    title: "Balanced",
    subtitle: "Recommended",
    description: "Balance image quality and file size while retaining text.",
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

const TARGETS = [
  { value: "0", label: "Automatic" },
  { value: "100", label: "100 KB" },
  { value: "200", label: "200 KB" },
  { value: "500", label: "500 KB" },
  { value: "1024", label: "1 MB" },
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
  const [file, setFile] = useState(null);
  const [mode, setMode] = useState("balanced");
  const [targetKb, setTargetKb] = useState("0");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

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

  // Reset the compression tool
  const resetAll = () => {
    if (busyRef.current) return;

    setFile(null);
    setResult(null);
    setError(null);
    setMode("balanced");
    setTargetKb("0");
  };

  // Keep the selected PDF and allow another compression attempt
  const tryAgain = () => {
    if (busyRef.current) return;

    setResult(null);
    setError(null);
  };

  // Submit compression settings to the backend
  const handleCompress = async () => {
    if (!file || busyRef.current) return;

    busyRef.current = true;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();

      formData.append("file", file);
      formData.append("mode", mode);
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

      // Never return a file larger than the original
      const originalReturned = blob.size >= file.size;
      const finalBlob = originalReturned ? file : blob;

      const originalSize = file.size;
      const finalSize = finalBlob.size;
      const savedBytes = originalSize - finalSize;
      const savedPercent =
        (savedBytes / originalSize) * 100;

      const targetBytes = Number(targetKb) * 1024;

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
        err.message || "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
      busyRef.current = false;
    }
  };

  const targetBytes = Number(targetKb) * 1024;

  return (
    <>
      <title>
        Compress PDF Online | Reduce PDF File Size | PDF MACHINE
      </title>

      <meta
        name="description"
        content="Compress PDF files online with Low, Balanced and Extreme compression modes. Choose a target file size and compare actual savings."
      />

      <main className="pt-15 pb-20 px-4 md:px-6 min-h-screen bg-slate-50/50 flex flex-col items-center">

        {/* Page header */}
        <div className="text-center mb-10 max-w-3xl">
          <h1 className="text-3xl md:text-5xl font-extrabold text-slate-900 tracking-tight">
            Compress <span className="text-[#FF3B1D]">PDF</span> Hub
          </h1>

          <p className="text-slate-500 mt-3 text-base md:text-lg font-medium">
            Reduce your PDF file size with the right balance of quality and compression.
          </p>
        </div>

        {/* Main compression card */}
        <div className="w-full max-w-3xl bg-white rounded-[2rem] md:rounded-[2.5rem] p-6 md:p-10 shadow-xl border border-slate-100">

          {/* File upload */}
          {!file && (
            <label className="relative h-64 md:h-72 rounded-3xl border-2 border-dashed border-slate-200 hover:border-[#FF3B1D] hover:bg-orange-50/30 flex flex-col items-center justify-center cursor-pointer transition-all group">

              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleFileChange}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />

              <div className="w-20 h-20 bg-orange-50 text-[#FF3B1D] rounded-3xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                <Upload className="w-9 h-9" />
              </div>

              <h3 className="text-xl font-bold text-slate-900">
                Select PDF File
              </h3>

              <p className="text-sm text-slate-500 mt-2">
                Click to browse your document
              </p>

              <p className="text-xs text-slate-400 mt-3">
                Maximum file size: 50 MB
              </p>
            </label>
          )}

          {file && !result && (
            <div className="space-y-7">

              {/* Selected file information */}
              <div className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-100 p-4 rounded-2xl">

                <div className="flex items-center gap-3 min-w-0">

                  <div className="w-12 h-12 shrink-0 rounded-xl bg-orange-100 text-[#FF3B1D] flex items-center justify-center">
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

              {/* Compression mode selection */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-4">
                  Compression Level
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">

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
                        className={`text-left p-4 rounded-2xl border-2 transition-all cursor-pointer disabled:opacity-60 ${
                          selected
                            ? "border-[#FF3B1D] bg-orange-50"
                            : "border-slate-100 hover:bg-slate-50"
                        }`}
                      >

                        <ModeIcon
                          className={`w-7 h-7 mb-3 ${
                            selected
                              ? "text-[#FF3B1D]"
                              : "text-slate-500"
                          }`}
                        />

                        <p className="font-bold text-slate-900">
                          {item.title}
                        </p>

                        <p className="text-xs text-[#FF3B1D] font-semibold mt-1">
                          {item.subtitle}
                        </p>

                        <p className="text-xs text-slate-500 leading-relaxed mt-3">
                          {item.description}
                        </p>

                      </button>
                    );
                  })}

                </div>
              </div>

              {/* Image quality warnings */}
              {mode !== "low" && (
                <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl p-4 text-amber-800">

                  <AlertTriangle className="w-5 h-5 shrink-0" />

                  <div>
                    <p className="text-sm font-bold">
                      {mode === "extreme"
                        ? "Extreme compression warning"
                        : "Image quality notice"}
                    </p>

                    <p className="text-xs leading-relaxed mt-1">
                      {mode === "extreme"
                        ? "Images may become noticeably less sharp. Check the result before printing or sharing."
                        : "Embedded images may be resized or recompressed. Existing selectable text is generally retained."}
                    </p>
                  </div>

                </div>
              )}

              {/* Target file size selection */}
              <div>

                <div className="flex items-center gap-2 mb-4">
                  <Target className="w-5 h-5 text-[#FF3B1D]" />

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
                      className={`py-3 px-2 rounded-xl border-2 text-xs font-bold cursor-pointer transition-all disabled:opacity-60 ${
                        targetKb === item.value
                          ? "border-[#FF3B1D] bg-orange-50 text-[#FF3B1D]"
                          : "border-slate-100 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}

                </div>

                <p className="text-xs text-slate-500 mt-3 leading-relaxed">
                  Target sizes are best-effort. The achievable size depends on the contents of your PDF and the selected compression level.
                </p>

                {targetBytes > 0 && file.size <= targetBytes && (
                  <div className="mt-3 flex items-center gap-2 text-green-700 bg-green-50 p-3 rounded-xl text-xs font-medium">
                    <CheckCircle className="w-4 h-4 shrink-0" />
                    Your original PDF already meets the selected target size.
                  </div>
                )}

                {targetBytes > 0 && mode === "low" && file.size > targetBytes && (
                  <div className="mt-3 flex items-start gap-2 text-blue-700 bg-blue-50 p-3 rounded-xl text-xs">
                    <Info className="w-4 h-4 shrink-0" />
                    Low compression may not reach a small target. Try Balanced or Extreme if necessary.
                  </div>
                )}

              </div>

              {/* Document compatibility notice */}
              <p className="text-xs text-slate-400 leading-relaxed">
                Compression can affect digital signatures and certain advanced PDF features. Always keep your original document.
              </p>

              {/* Processing status */}
              {loading && (
                <div
                  role="status"
                  className="bg-orange-50 rounded-2xl p-6 text-center"
                >
                  <Loader2 className="w-9 h-9 text-[#FF3B1D] animate-spin mx-auto mb-3" />

                  <p className="text-sm font-bold text-slate-800">
                    Compressing your PDF...
                  </p>

                  <p className="text-xs text-slate-500 mt-2">
                    Larger documents and target-size attempts may take longer.
                  </p>
                </div>
              )}

              {/* Compression action */}
              <button
                onClick={handleCompress}
                disabled={loading}
                className="w-full py-4 rounded-xl bg-[#FF3B1D] hover:bg-orange-600 text-white font-bold text-base shadow-lg transition-all cursor-pointer disabled:opacity-60 disabled:cursor-wait flex items-center justify-center gap-3"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <Zap className="w-5 h-5" />
                    Compress PDF Now
                  </>
                )}
              </button>

            </div>
          )}

          {/* Error display */}
          {error && (
            <div
              role="alert"
              className="mt-5 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3 text-red-600"
            >
              <AlertTriangle className="w-5 h-5 shrink-0" />

              <div>
                <p className="text-sm font-bold">
                  Unable to process PDF
                </p>

                <p className="text-xs mt-1">
                  {error}
                </p>
              </div>

            </div>
          )}

          {/* Compression result */}
          {result && (
            <div className="text-center space-y-6 py-4">

              <div className={`w-20 h-20 mx-auto rounded-full flex items-center justify-center ${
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
                    : "Compression Successful!"}
                </h2>

                <p className="text-sm text-slate-500 mt-2 leading-relaxed">
                  {result.originalReturned
                    ? "The selected settings could not reduce the file size further. Your original PDF has been retained."
                    : "Your PDF file size has been successfully reduced."}
                </p>
              </div>

              {/* Original and final file size */}
              <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">

                <div className="flex-1">
                  <p className="text-xs uppercase font-bold text-slate-400 tracking-wider">
                    Original Size
                  </p>

                  <p className="text-xl md:text-2xl font-bold text-slate-700 mt-2">
                    {formatBytes(result.originalSize)}
                  </p>
                </div>

                <ArrowRight className="w-6 h-6 text-slate-300 rotate-90 sm:rotate-0" />

                <div className="flex-1">
                  <p className="text-xs uppercase font-bold text-slate-400 tracking-wider">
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

              {/* Accurate compression statistics */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5">

                <div className="flex items-center justify-between mb-3">

                  <div className="text-left">
                    <p className="text-xs text-slate-500 font-bold uppercase">
                      Space Saved
                    </p>

                    <p className="font-bold text-slate-900 mt-1">
                      {formatBytes(result.savedBytes)}
                    </p>
                  </div>

                  <p className="text-2xl font-extrabold text-green-600">
                    {result.savedPercent.toFixed(2)}%
                  </p>

                </div>

                <div
                  role="progressbar"
                  aria-label="File size reduction"
                  aria-valuenow={result.savedPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="w-full bg-slate-100 h-3 rounded-full overflow-hidden"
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
                <div className={`text-left p-4 rounded-xl border flex items-start gap-3 ${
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
                        This is the smallest result found with the selected settings. You may try a stronger compression level.
                      </p>
                    )}
                  </div>

                </div>
              )}

              {/* Download and retry actions */}
              <a
                href={result.url}
                download={
                  result.originalReturned
                    ? file.name
                    : `compressed_${file.name}`
                }
                className="w-full py-4 rounded-xl bg-[#FF3B1D] hover:bg-orange-600 text-white font-bold text-lg shadow-lg flex items-center justify-center gap-3 transition-all"
              >
                <Download className="w-6 h-6" />

                {result.originalReturned
                  ? "Download Original PDF"
                  : "Download Compressed PDF"}
              </a>

              <button
                onClick={tryAgain}
                className="w-full py-3 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Try Different Compression Settings
              </button>

              <button
                onClick={resetAll}
                className="text-sm text-slate-400 hover:text-[#FF3B1D] font-bold cursor-pointer"
              >
                Compress Another PDF
              </button>

            </div>
          )}

        </div>

        {/* Instructions section */}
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
                title: "Choose Settings",
                text: "Select Low, Balanced or Extreme compression and an optional target size.",
              },
              {
                title: "Download Result",
                text: "Compare actual file sizes and download your result.",
              },
            ].map((step, index) => (
              <div
                key={step.title}
                className="space-y-3"
              >
                <div className="w-12 h-12 mx-auto rounded-full bg-orange-50 text-[#FF3B1D] flex items-center justify-center font-bold text-xl">
                  {index + 1}
                </div>

                <h3 className="text-sm font-bold text-slate-800 uppercase">
                  {step.title}
                </h3>

                <p className="text-sm text-slate-500 leading-relaxed">
                  {step.text}
                </p>
              </div>
            ))}

          </div>
        </section>

        {/* Privacy and quality information */}
        <section className="max-w-4xl w-full mt-16 bg-white rounded-3xl border border-slate-100 p-8 md:p-12 text-center">

          <ShieldCheck className="w-10 h-10 text-[#FF3B1D] mx-auto mb-4" />

          <h2 className="text-2xl font-bold text-slate-900">
            Smart PDF Compression
          </h2>

          <p className="text-sm text-slate-500 leading-relaxed mt-4 max-w-2xl mx-auto">
            PDF Machine processes documents on the server and attempts to remove temporary processing files when each request finishes. Compression results are compared against your original file so you never receive a larger download.
          </p>

        </section>

      </main>
    </>
  );
}
