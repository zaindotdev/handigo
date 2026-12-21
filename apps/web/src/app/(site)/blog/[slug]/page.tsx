// src/app/blog/[slug]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ArticleShell } from "@/components/site/blog-article";
import { getPost, POSTS } from "@/lib/blog";

// Only the slugs in src/lib/blog.ts exist. Anything else is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return POSTS.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) return {};

  const description = post.seoDescription ?? post.description;

  return {
    title: `${post.title} | Handigo`,
    description,
    openGraph: {
      title: post.title,
      description,
      type: "article",
      publishedTime: post.date,
      images: [post.image],
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  const { default: Content } = await import(`@/content/blog/${slug}.mdx`);
  const related = POSTS.filter((item) => item.slug !== slug);

  return (
    <ArticleShell post={post} related={related}>
      <Content />
    </ArticleShell>
  );
}