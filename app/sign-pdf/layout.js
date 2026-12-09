import ToolSchema from "../components/ToolSchema";
export const metadata = {
  title: "Sign PDF Online - Free Electronic Signature Tool | PDF Machine",
  description:
    "Sign PDF files online for free. Add electronic signatures, text, and stamps to your documents directly in your browser.",
  alternates: {
    canonical: "https://pdfmachine.pro/sign-pdf",
  },
  openGraph: {
    title: "Sign PDF Online | PDF Machine",
    description:
      "Add electronic signatures to your PDF documents online.",
    url: "https://pdfmachine.pro/sign-pdf",
    siteName: "PDF Machine",
    type: "website",
  },
};

export default function SignPDFLayout({ children }) {
  return (
    <>
      <ToolSchema
        name="PDF Machine - Sign PDF"
        description="Add electronic signatures, text, and stamps to PDF documents online for free."
        path="/sign-pdf"
        features={[
          "Add electronic signatures",
          "Add text to PDF documents",
          "Add stamps to PDF pages",
          "Browser-based PDF signing",
          "Download signed PDF documents",
        ]}
      />
      {children}
    </>
  );
}
