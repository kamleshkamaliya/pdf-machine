export default function ToolSchema({
  name,
  description,
  path,
  features = [],
}) {
  const url = `https://pdfmachine.pro${path}`;

  const schema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": `${url}#software`,
    name,
    description,
    url,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any",
    browserRequirements: "Requires a web browser",
    isAccessibleForFree: true,
    inLanguage: "en",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    publisher: {
      "@id": "https://pdfmachine.pro/#organization",
    },
    ...(features.length > 0 && {
      featureList: features,
    }),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
      }}
    />
  );
}
