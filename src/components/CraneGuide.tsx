"use client";

import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Lightbulb, MousePointer2 } from "lucide-react";
import { useState } from "react";
import { craneSteps } from "@/data/lessons";
import { OrigamiScene } from "./OrigamiScene";

export function CraneGuide() {
  const [step, setStep] = useState(0);
  const current = craneSteps[step];
  const progress = ((step + 1) / craneSteps.length) * 100;

  const visibleSteps = craneSteps
    .map((item, index) => ({ item, index }))
    .filter(({ index }) => Math.abs(index - step) <= 1);

  return (
    <main className="guide-main">
      <section className="guide-stage-column">
        <div className="guide-breadcrumb">
          <span>Origami crane</span>
          <span>•</span>
          <span>Beginner</span>
        </div>
        <h1 className="guide-title">Step {step + 1}: {current.name}</h1>
        <div className="guide-canvas">
          <OrigamiScene
            shape="crane"
            color="#f1ece2"
            progress={step / (craneSteps.length - 1)}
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

      <aside className="guide-sidebar" aria-label="Lesson steps">
        <div className="progress-head">
          <span>Progress</span>
          <span>{step + 1} / {craneSteps.length}</span>
        </div>
        <div className="progress-track">
          <span style={{ "--progress": `${progress}%` } as CSSProperties} />
        </div>

        <div className="step-list">
          {visibleSteps.map(({ item, index }) => {
            const active = index === step;
            return (
              <button
                className={`step-preview ${active ? "is-active" : ""}`}
                key={item.name}
                type="button"
                onClick={() => setStep(index)}
              >
                <span className="step-number">{index + 1}</span>
                <span>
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
          {step < craneSteps.length - 1 ? (
            <button className="button-primary" type="button" onClick={() => setStep((value) => value + 1)}>
              Next fold <ArrowRight size={15} />
            </button>
          ) : (
            <Link className="button-primary" href="/studio">
              Keep creating <ArrowRight size={15} />
            </Link>
          )}
        </div>
      </aside>
    </main>
  );
}
