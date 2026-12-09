import ToolSchema from "../components/ToolSchema";

export const metadata = {
  title: "Split PDF Online - Extract PDF Pages Free | PDF Machine",
  description:
    "Split PDF files online for free. Extract individual pages or selected page ranges into separate PDF documents without registration.",
  alternates: {
    canonical: "https://pdfmachine.pro/split-pdf",
  },
  openGraph: {
    title: "Split PDF Online for Free | PDF Machine",
    description: "Separate PDF pages or extract selected page ranges.",
    url: "https://pdfmachine.pro/split-pdf",
    siteName: "PDF Machine",
    type: "website",
  },
};

export default function SplitPDFLayout({ children }) {
  return (
    <>
      <ToolSchema
        name="PDF Machine - Split PDF"
        description="Split PDF documents and extract individual pages or selected page ranges online for free."
        path="/split-pdf"
        features={[
          "Split PDF documents",
          "Extract individual pages",
          "Extract selected page ranges",
          "Download separate PDF documents",
          "No registration required",
        ]}
      />
      {children}
    </>
  );
}
