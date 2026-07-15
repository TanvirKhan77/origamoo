import type { Metadata } from "next";
import { CraneGuide } from "@/components/CraneGuide";
import { Footer } from "@/components/Footer";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Peace Crane — Guided Lesson",
  description: "Fold a classic origami crane through six clear steps with a movable 3D model.",
};

export default function CraneLessonPage() {
  return (
    <div className="guide-page">
      <SiteHeader />
      <CraneGuide />
      <Footer />
    </div>
  );
}
