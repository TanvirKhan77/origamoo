"use client";

import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Lightbulb, MousePointer2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Lesson } from "@/data/lessons";
import { OrigamiScene } from "./OrigamiScene";

export function OrigamiGuide({ lesson }: { lesson: Lesson }) {
  const [step, setStep] = useState(0);
  const current = lesson.guide[step];
  const progress = ((step + 1) / lesson.guide.length) * 100;
  const modelProgress = lesson.guide.length > 1 ? step / (lesson.guide.length - 1) : 1;
  const activeStepRef = useRef<HTMLButtonElement | null>(null);
  const phaseOrder = ["Foundation", "Base", "Structure", "Shaping", "Finish"];
  const phaseIndex = phaseOrder.indexOf(current.phase);

  useEffect(() => {
    activeStepRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [step]);

  return (
    <main className="guide-main">
      <section className="guide-stage-column">
        <div className="guide-breadcrumb">
          <span>{lesson.title}</span>
          <span>•</span>
          <span>{lesson.difficulty}</span>
          <span>•</span>
          <span>{lesson.minutes} min</span>
        </div>
        <h1 className="guide-title">Step {step + 1}: {current.name}</h1>
        <div className="guide-canvas">
          <OrigamiScene
            shape={lesson.shape}
            color={lesson.accent}
            progress={modelProgress}
            showGrid={false}
            controls
          />
          <div className="guide-caption">
            <span>{current.short}</span>
            <span className="canvas-hint" style={{ position: "static" }}>
              <MousePointer2 size={13} /> Rotate to inspect
            </span>
          </div>
        </div>
      </section>

      <aside className="guide-sidebar" aria-label={`${lesson.title} lesson steps`}>
        <div className="guide-phase-row">
          <span>Phase {phaseIndex + 1} of {phaseOrder.length}</span>
          <strong>{current.phase}</strong>
          <span className={`guide-step-kind guide-step-kind--${current.kind}`}>
            {current.kind === "prepare" ? "Positioning" : "Fold action"}
          </span>
        </div>
        <div className="progress-head">
          <span>{lesson.japanese} progress</span>
          <span>{step + 1} / {lesson.guide.length}</span>
        </div>
        <div className="progress-track">
          <span style={{ "--progress": `${progress}%` } as CSSProperties} />
        </div>

        <div className="step-list">
          {lesson.guide.map((item, index) => {
            const active = index === step;
            return (
              <button
                ref={active ? activeStepRef : undefined}
                className={`step-preview ${item.kind === "prepare" ? "is-prepare" : "is-fold"} ${active ? "is-active" : ""}`}
                key={item.name}
                type="button"
                aria-current={active ? "step" : undefined}
                onClick={() => setStep(index)}
              >
                <span className="step-number">{index + 1}</span>
                <span className="step-summary">
                  <span className="step-type">{item.kind === "prepare" ? "Position" : "Fold"} · {item.phase}</span>
                  <strong>{item.name}</strong>
                  {!active && <p>{item.short}</p>}
                </span>
                {active && (
                  <span className="active-step-copy">
                    <p>{item.instruction}</p>
                    <span className="pro-tip">
                      <span><Lightbulb size={13} /> Pro tip</span>
                      <p>{item.tip}</p>
                    </span>
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="guide-actions">
          <button
            className="button-secondary"
            type="button"
            disabled={step === 0}
            onClick={() => setStep((value) => Math.max(0, value - 1))}
          >
            <ArrowLeft size={15} /> Previous
          </button>
          {step < lesson.guide.length - 1 ? (
            <button className="button-primary" type="button" onClick={() => setStep((value) => value + 1)}>
              Next fold <ArrowRight size={15} />
            </button>
          ) : (
            <Link className="button-primary" href="/learn">
              <Check size={15} /> Finish lesson
            </Link>
          )}
        </div>
      </aside>
    </main>
  );
}
