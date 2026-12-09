import ToolSchema from "../components/ToolSchema";

export const metadata = {
  title: "Merge PDF Online - Combine PDF Files Free | PDF Machine",
  description:
    "Combine multiple PDF files into one document online for free. Arrange your files in the desired order and merge them without registration.",
  alternates: {
    canonical: "https://pdfmachine.pro/merge-pdf",
  },
  openGraph: {
    title: "Merge PDF Online for Free | PDF Machine",
    description: "Combine multiple PDF files into one document online.",
    url: "https://pdfmachine.pro/merge-pdf",
    siteName: "PDF Machine",
    type: "website",
  },
};

export default function MergePDFLayout({ children }) {
  return (
    <>
      <ToolSchema
        name="PDF Machine - Merge PDF"
        description="Combine multiple PDF files into a single document online for free."
        path="/merge-pdf"
        features={[
          "Combine multiple PDF files",
          "Arrange PDF files before merging",
          "Download merged PDF documents",
          "No registration required",
        ]}
      />
      {children}
    </>
  );
}