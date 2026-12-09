import ToolSchema from "../components/ToolSchema";
export const metadata = {
  title: "JPG to PDF Converter Online Free | PDF Machine",
  description:
    "Convert JPG and PNG images into PDF files online for free. Combine multiple images into a single PDF document without registration.",
  alternates: {
    canonical: "https://pdfmachine.pro/jpg-to-pdf",
  },
  openGraph: {
    title: "JPG to PDF Converter | PDF Machine",
    description: "Convert and combine images into a PDF document online.",
    url: "https://pdfmachine.pro/jpg-to-pdf",
    siteName: "PDF Machine",
    type: "website",
  },
};

export default function JpgToPDFLayout({ children }) {
  return (
    <>
      <ToolSchema
        name="PDF Machine - JPG to PDF Converter"
        description="Convert JPG and PNG images into PDF documents online for free."
        path="/jpg-to-pdf"
        features={[
          "Convert JPG images to PDF",
          "Convert PNG images to PDF",
          "Combine multiple images into one PDF",
          "Download PDF documents",
          "No registration required",
        ]}
      />
      {children}
    </>
  );
}