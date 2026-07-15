import Link from "next/link";
import { ArrowRight, Compass, Layers3, MousePointer2, Move3D, Sparkles } from "lucide-react";
import { Footer } from "@/components/Footer";
import { OrigamiScene } from "@/components/OrigamiScene";
import { OrigamiThumbnail } from "@/components/OrigamiThumbnail";
import { SiteHeader } from "@/components/SiteHeader";
import { lessons } from "@/data/lessons";

export default function Home() {
  const featured = lessons.slice(0, 3);

  return (
    <>
      <SiteHeader />
      <main className="home-main">
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">A digital origami studio</p>
            <h1 className="display-title">
              Every fold is <em>yours.</em>
            </h1>
            <p>
              Shape paper freely in a tactile 3D space or follow calm, precise guidance from your
              first crease to the final form.
            </p>
            <div className="hero-actions">
              <Link className="button-primary" href="/studio">
                Open the studio <ArrowRight size={16} />
              </Link>
              <Link className="button-secondary" href="/learn">
                Browse lessons
              </Link>
            </div>
            <div className="hero-note">
              <span className="rule" />
              No sign-up. No downloads. Just start folding.
            </div>
          </div>

          <div className="hero-visual">
            <OrigamiScene className="hero-canvas" shape="crane" color="#f1ece1" autoRotate controls />
            <div className="canvas-badge">Live 3D model</div>
            <div className="canvas-hint">
              <MousePointer2 size={14} /> Drag to explore
            </div>
          </div>
        </section>

        <section className="studio-intro">
          <div className="studio-intro-inner">
            <div className="crease-demo" aria-hidden="true">
              <div className="crease-paper">
                <div className="crease-fold" />
              </div>
            </div>
            <div className="studio-intro-copy">
              <p className="eyebrow">The workbench</p>
              <h2 className="section-title">A quiet space for curious hands.</h2>
              <p>
                Choose a crease, set its direction, and fold through the angle in real time. Orbit
                around the sheet to understand what the paper is doing—not just what it looks like
                from above.
              </p>
              <Link className="button-primary" href="/studio">
                Try a free fold <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </section>

        <section className="benefits">
          <div className="section-heading-row">
            <div>
              <p className="eyebrow">Fold with clarity</p>
              <h2 className="section-title">Paper, made legible.</h2>
            </div>
            <p className="section-copy">
              Origamoo pairs the freedom of a workbench with the reassurance of a patient teacher.
            </p>
          </div>
          <div className="benefit-grid">
            <article className="benefit-card">
              <span className="benefit-number">01</span>
              <Move3D size={28} strokeWidth={1.5} />
              <h3 className="card-title">See every angle</h3>
              <p>Rotate, zoom, and inspect the model in space so hidden layers finally make sense.</p>
            </article>
            <article className="benefit-card">
              <span className="benefit-number">02</span>
              <Layers3 size={28} strokeWidth={1.5} />
              <h3 className="card-title">Feel the sequence</h3>
              <p>Move through each fold at your pace with crease directions, progress, and focused tips.</p>
            </article>
            <article className="benefit-card">
              <span className="benefit-number">03</span>
              <Sparkles size={28} strokeWidth={1.5} />
              <h3 className="card-title">Make it personal</h3>
              <p>Change the paper, color, fold angle, and form. Your workbench remembers no rules.</p>
            </article>
          </div>
        </section>

        <section className="lesson-preview" id="gallery">
          <div className="section-heading-row">
            <div>
              <p className="eyebrow">Guided folds</p>
              <h2 className="section-title">Choose a way in.</h2>
            </div>
            <Link className="lesson-link" href="/learn">
              View all lessons <ArrowRight size={15} />
            </Link>
          </div>
          <div className="lesson-grid">
            {featured.map((lesson) => (
              <article className="lesson-card" key={lesson.slug}>
                <div className="lesson-visual">
                  <OrigamiThumbnail shape={lesson.shape} color={lesson.accent} />
                  <span className="lesson-meta">{lesson.minutes} min</span>
                </div>
                <div className="lesson-body">
                  <div className="lesson-kicker">
                    <span>{lesson.japanese}</span>
                    <span>{lesson.difficulty}</span>
                  </div>
                  <h3 className="lesson-title">{lesson.title}</h3>
                  <p>{lesson.description}</p>
                  <Link className="lesson-link" href={lesson.slug === "crane" ? "/learn/crane" : "/studio"}>
                    {lesson.slug === "crane" ? "Begin lesson" : "Open in studio"} <ArrowRight size={15} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="philosophy-wrap" id="philosophy">
          <div className="philosophy">
            <div className="paper-stack" aria-hidden="true">
              <span style={{ "--r": "-15deg", "--c": "#b21e2b" } as React.CSSProperties} />
              <span style={{ "--r": "8deg", "--c": "#bd9a48" } as React.CSSProperties} />
              <span style={{ "--r": "-2deg", "--c": "#f8f3e8" } as React.CSSProperties} />
            </div>
            <div className="philosophy-copy">
              <p className="eyebrow">Our philosophy</p>
              <div className="quote-mark">“</div>
              <h2 className="section-title">More than geometry.</h2>
              <p>
                Origami is a conversation between intention and material. Origamoo keeps the tools
                quiet so you can notice that conversation—one crease, one decision, one small act of
                patience at a time.
              </p>
              <Link className="button-dark" href="/learn">
                Find your first fold <Compass size={15} />
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
