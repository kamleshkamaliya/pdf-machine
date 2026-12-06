import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function sitemap() {
  const baseUrl = "https://pdfmachine.pro";

  const pageRoutes = [
    "/",
    "/blog",
    "/merge-pdf",
    "/split-pdf",
    "/compress-pdf",
    "/jpg-to-pdf",
    "/pdf-to-jpg",
    "/pdf-to-word",
    "/word-to-pdf",
    "/sign-pdf",
    "/protect-pdf",
    "/unlock-pdf",
    "/resume-scorer",
    "/chat-pdf",
    "/contact",
    "/privacy-policy",
    "/terms",
  ];

  const staticEntries = pageRoutes.map((route) => ({
    url: `${baseUrl}${route}`,
  }));

  const posts = await prisma.post.findMany({
    where: { status: "PUBLISHED" },
    select: {
      slug: true,
      updatedAt: true,
    },
  });

  const blogEntries = posts.map((post) => ({
    url: `${baseUrl}/blog/${post.slug}`,
    lastModified: post.updatedAt,
  }));

  return [...staticEntries, ...blogEntries];
}