import ResumeScorerClient from "./ResumeScorerClient";

export const metadata = {
  title: "Free AI Resume Checker - Resume Score & Feedback | PDF Machine",
  description:
    "Analyze your resume with AI and receive feedback on skills, formatting, content, and potential improvements. Free online resume checker.",
  alternates: {
    canonical: "https://pdfmachine.pro/resume-scorer",
  },
  openGraph: {
    title: "Free AI Resume Checker | PDF Machine",
    description:
      "Get AI-powered resume feedback and suggestions for improving your CV.",
    url: "https://pdfmachine.pro/resume-scorer",
    siteName: "PDF Machine",
    locale: "en_US",
    type: "website",
  },
};

export default function Page() {
  return <ResumeScorerClient />;
}