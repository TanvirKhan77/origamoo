import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { LessonLibrary } from "@/components/LessonLibrary";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Guided Origami Lessons",
  description: "Browse static, interactive origami guides by shape, level, and folding time.",
};

export default function LearnPage() {
  return (
    <>
      <SiteHeader />
      <main className="learn-page">
        <section className="learn-hero">
          <p className="eyebrow">Instruction library</p>
          <h1 className="display-title">Learn one fold at a time.</h1>
          <p>
            Clear sequences, movable 3D models, and small notes that explain not only where the
            paper goes, but why the fold works.
          </p>
        </section>
        <LessonLibrary />
      </main>
      <Footer />
    </>
  );
}
