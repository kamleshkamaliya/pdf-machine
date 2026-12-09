import ToolSchema from "../components/ToolSchema";
export const metadata = {
  title: "Compress PDF Online - Reduce PDF File Size Free | PDF Machine",
  description:
    "Reduce PDF file size online for free. Choose standard optimization or strong compression to balance file size and document quality.",
  alternates: {
    canonical: "https://pdfmachine.pro/compress-pdf",
  },
  openGraph: {
    title: "Compress PDF Online for Free | PDF Machine",
    description: "Reduce PDF file size with flexible compression options.",
    url: "https://pdfmachine.pro/compress-pdf",
    siteName: "PDF Machine",
    type: "website",
  },
};

export default function CompressPDFLayout({ children }) {
  return (
    <>
      <ToolSchema
        name="PDF Machine - Compress PDF"
        description="Reduce PDF file size online with flexible compression options for easier sharing and storage."
        path="/compress-pdf"
        features={[
          "Reduce PDF file size",
          "Standard PDF optimization",
          "Strong PDF compression",
          "Download compressed PDF documents",
          "No registration required",
        ]}
      />
      {children}
    </>
  );
}