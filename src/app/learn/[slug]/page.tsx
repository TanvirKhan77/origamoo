import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Footer } from "@/components/Footer";
import { OrigamiGuide } from "@/components/OrigamiGuide";
import { SiteHeader } from "@/components/SiteHeader";
import { getLesson, lessons } from "@/data/lessons";

export const dynamicParams = false;

export function generateStaticParams() {
  return lessons.map((lesson) => ({ slug: lesson.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const lesson = getLesson(slug);
  if (!lesson) return {};
  return {
    title: `${lesson.title} — Guided Lesson`,
    description: `Fold ${lesson.title} through ${lesson.guide.length} clear stages with a movable 3D model.`,
  };
}

export default async function OrigamiLessonPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const lesson = getLesson(slug);
  if (!lesson) notFound();

  return (
    <div className="guide-page">
      <SiteHeader />
      <OrigamiGuide lesson={lesson} />
      <Footer />
    </div>
  );
}
