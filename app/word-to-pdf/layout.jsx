import ToolSchema from "../components/ToolSchema";

export const metadata = {
  title: "Word to PDF Converter Online Free | PDF Machine",
  description:
    "Convert Word documents in DOC and DOCX formats to PDF online for free. No software installation or registration required.",
  alternates: {
    canonical: "https://pdfmachine.pro/word-to-pdf",
  },
  openGraph: {
    title: "Word to PDF Converter | PDF Machine",
    description: "Convert Word documents into PDF files online.",
    url: "https://pdfmachine.pro/word-to-pdf",
    siteName: "PDF Machine",
    type: "website",
  },
};
export default function Layout({ children }) {
  return (
    <>
      <ToolSchema
        name="PDF Machine - Word to PDF Converter"
        description="Convert DOC and DOCX Word documents into PDF files online for free."
        path="/word-to-pdf"
        features={[
          "Convert DOC files to PDF",
          "Convert DOCX files to PDF",
          "Download converted PDF documents",
          "No software installation required",
          "No registration required",
        ]}
      />
      {children}
    </>
  );
}
