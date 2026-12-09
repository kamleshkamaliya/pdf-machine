import ToolSchema from "../components/ToolSchema";
export const metadata = {
  title: "PDF to JPG Converter Online Free | PDF Machine",
  description:
    "Convert PDF pages into JPG images online for free. Extract images from multiple PDF documents without installing software or creating an account.",
  alternates: {
    canonical: "https://pdfmachine.pro/pdf-to-jpg",
  },
  openGraph: {
    title: "PDF to JPG Converter | PDF Machine",
    description: "Convert PDF document pages into JPG images online.",
    url: "https://pdfmachine.pro/pdf-to-jpg",
    siteName: "PDF Machine",
    type: "website",
  },
};
export default function PDFToJpgLayout({ children }) {
  return (
    <>
      <ToolSchema
        name="PDF Machine - PDF to JPG Converter"
        description="Convert PDF document pages into JPG images online for free."
        path="/pdf-to-jpg"
        features={[
          "Convert PDF pages to JPG images",
          "Convert multiple PDF documents",
          "Download converted JPG images",
          "No software installation required",
          "No registration required",
        ]}
      />
      {children}
    </>
  );
}