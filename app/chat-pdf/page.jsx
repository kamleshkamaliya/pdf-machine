import ChatPDFClient from "./ChatPDFClient";
import ToolSchema from "../components/ToolSchema";
export const metadata = {
  title: "Chat with PDF Online Free - AI PDF Assistant | PDF Machine",
  description:
    "Ask questions about your PDF documents, generate summaries, and explore document content with an AI-powered PDF assistant.",
  alternates: {
    canonical: "https://pdfmachine.pro/chat-pdf",
  },
  openGraph: {
    title: "Chat with PDF Online | PDF Machine",
    description:
      "Ask questions and explore your PDF documents using AI.",
    url: "https://pdfmachine.pro/chat-pdf",
    siteName: "PDF Machine",
    locale: "en_US",
    type: "website",
  },
};

export default function ChatPDFPage() {
  return (
    <>
      <ToolSchema
        name="PDF Machine - Chat with PDF"
        description="Ask questions about PDF documents and generate summaries using an AI-powered document assistant. Usage limits apply."
        path="/chat-pdf"
        features={[
          "AI-powered PDF assistant",
          "Ask questions about PDF content",
          "Generate document summaries",
          "Explore document information",
          "AI-generated explanations",
        ]}
      />
      <ChatPDFClient />
    </>
  );
}