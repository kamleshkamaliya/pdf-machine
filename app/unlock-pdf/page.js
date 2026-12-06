import UnlockPDFClient from "./UnlockPDFClient";

export const metadata = {
  title: "Unlock PDF Online - Remove PDF Password Free | PDF Machine",
  description:
    "Remove password protection from your PDF files online using the existing password. Free PDF unlocker with no registration required.",
  alternates: {
    canonical: "https://pdfmachine.pro/unlock-pdf",
  },
  openGraph: {
    title: "Unlock PDF Online for Free | PDF Machine",
    description:
      "Remove password protection from PDF documents you have permission to unlock.",
    url: "https://pdfmachine.pro/unlock-pdf",
    siteName: "PDF Machine",
    locale: "en_US",
    type: "website",
  },
};

export default function Page() {
  return <UnlockPDFClient />;
}