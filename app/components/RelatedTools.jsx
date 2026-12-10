import Link from "next/link";

const tools = {
  "merge-pdf": "Merge PDF",
  "split-pdf": "Split PDF",
  "compress-pdf": "Compress PDF",
  "sign-pdf": "Sign PDF",
  "protect-pdf": "Protect PDF",
  "unlock-pdf": "Unlock PDF",
  "jpg-to-pdf": "JPG to PDF",
  "pdf-to-jpg": "PDF to JPG",
  "word-to-pdf": "Word to PDF",
  "pdf-to-word": "PDF to Word",
  "resume-scorer": "AI Resume Checker",
  "chat-pdf": "Chat with PDF",
};

const relatedTools = {
  "merge-pdf": ["split-pdf", "compress-pdf", "sign-pdf"],
  "split-pdf": ["merge-pdf", "compress-pdf", "pdf-to-jpg"],
  "compress-pdf": ["merge-pdf", "split-pdf", "protect-pdf"],
  "sign-pdf": ["protect-pdf", "merge-pdf", "compress-pdf"],
  "protect-pdf": ["unlock-pdf", "sign-pdf", "compress-pdf"],
  "unlock-pdf": ["protect-pdf", "merge-pdf", "split-pdf"],
  "jpg-to-pdf": ["pdf-to-jpg", "merge-pdf", "compress-pdf"],
  "pdf-to-jpg": ["jpg-to-pdf", "split-pdf", "pdf-to-word"],
  "word-to-pdf": ["pdf-to-word", "compress-pdf", "sign-pdf"],
  "pdf-to-word": ["word-to-pdf", "split-pdf", "compress-pdf"],
  "resume-scorer": ["word-to-pdf", "pdf-to-word", "chat-pdf"],
  "chat-pdf": ["pdf-to-word", "split-pdf", "resume-scorer"],
};

export default function RelatedTools({ pathname }) {
  const current = (pathname || "").replace(/^\/+|\/+$/g, "");
  const related = relatedTools[current];

  if (!related) return null;

  return (
    <section
      aria-labelledby="related-tools-heading"
      className="w-full bg-slate-50 border-t border-slate-100 py-16 px-6"
    >
      <div className="max-w-4xl mx-auto text-center">
        <h2
          id="related-tools-heading"
          className="text-2xl md:text-3xl font-extrabold text-slate-900 mb-3"
        >
          Related PDF Tools
        </h2>

        <p className="text-slate-500 mb-8">
          Explore more free PDF and document tools from PDF Machine.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {related.map((slug) => (
            <Link
              key={slug}
              href={`/${slug}`}
              className="bg-white border border-slate-200 rounded-2xl p-6 font-bold text-slate-800 hover:border-[#FF3B1D] hover:text-[#FF3B1D] transition-colors"
            >
              {tools[slug]}
              <span aria-hidden="true" className="ml-2">→</span>
            </Link>
          ))}
        </div>

        <Link
          href="/#tools"
          className="inline-block mt-8 font-bold text-[#FF3B1D] hover:underline"
        >
          Explore All PDF Tools
        </Link>
      </div>
    </section>
  );
}
