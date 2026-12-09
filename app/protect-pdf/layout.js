import ToolSchema from "../components/ToolSchema";
export const metadata = {
  title: "Protect PDF Online - Password Protect PDF Files | PDF Machine",
  description:
    "Add password protection to your PDF files online for free. Encrypt your PDF documents easily without installing any software.",
  alternates: {
    canonical: "https://pdfmachine.pro/protect-pdf",
  },
  openGraph: {
    title: "Protect PDF Online | PDF Machine",
    description:
      "Add password protection to your PDF documents online.",
    url: "https://pdfmachine.pro/protect-pdf",
    siteName: "PDF Machine",
    type: "website",
  },
};

export default function ProtectPDFLayout({ children }) {
  return (
    <>
      <ToolSchema
        name="PDF Machine - Protect PDF"
        description="Add password protection to PDF documents online for free."
        path="/protect-pdf"
        features={[
          "Password protect PDF documents",
          "Encrypt PDF files",
          "Download password-protected PDFs",
          "No software installation required",
        ]}
      />
      {children}
    </>
  );
}