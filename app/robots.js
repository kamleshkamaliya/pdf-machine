export default function robots() {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api/"],
    },
    sitemap: "https://pdfmachine.pro/sitemap.xml",
    host: "https://pdfmachine.pro",
  };
}