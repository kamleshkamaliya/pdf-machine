import PdfToWordClient from "./PdfToWordClient";

// Search engine metadata
export const metadata = {
title: "PDF to Word Converter Online Free | PDF Machine",

  description:
    "Convert PDF to editable Word documents online for free. Supports standard PDF conversion and English OCR for scanned PDFs. No registration required.",

  keywords: [
    "pdf to word",
    "convert pdf to word",
    "pdf to docx",
    "free pdf to word converter",
    "online pdf converter",
    "editable word document",
    "scanned pdf to word",
    "ocr pdf to word",
  ],

  alternates: {
    canonical: "https://pdfmachine.pro/pdf-to-word",
  },

  openGraph: {
    title: "Free PDF to Word Converter",

    description:
      "Convert PDF files into editable Word documents with standard conversion and OCR support.",

    type: "website",

    url: "https://pdfmachine.pro/pdf-to-word",

    siteName: "PDF Machine",
  },

  twitter: {
    card: "summary",

    title: "Free PDF to Word Converter",

    description:
      "Convert text-based and scanned PDFs into editable Word documents online.",
  },

  robots: {
    index: true,
    follow: true,
  },
};

// Structured data for search engines
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",

  name: "PDF Machine - PDF to Word Converter",

  url: "https://pdfmachine.pro/pdf-to-word",

  applicationCategory: "UtilitiesApplication",

  operatingSystem: "Web",

  description:
    "An online PDF to Word converter with standard document conversion and English OCR for scanned PDFs.",

  isAccessibleForFree: true,

  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },

  featureList: [
    "PDF to DOCX conversion",
    "Editable Word documents",
    "English OCR for scanned PDFs",
    "Standard conversion up to 100 pages",
    "OCR conversion up to 10 pages",
    "Maximum upload size of 50 MB",
    "Server-side document processing",
    "No registration required",
  ],
};

export default function Page() {
  return (
    <>
      {/* Add structured data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(
            /</g,
            "\\u003c"
          ),
        }}
      />

      <PdfToWordClient />
    </>
  );
}