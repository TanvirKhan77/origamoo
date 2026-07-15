"use client";

import type { CSSProperties } from "react";
import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FlipHorizontal2,
  Grid3X3,
  PencilRuler,
  Redo2,
  RotateCw,
  Undo2,
} from "lucide-react";
import { OrigamiScene, type CreaseAxis, type OrigamiShape } from "@/components/OrigamiScene";
import { SiteHeader } from "@/components/SiteHeader";
import { craneSteps } from "@/data/lessons";

const colors = ["#f2eee5", "#b21e2b", "#b88624", "#35404a", "#c8765d"];
const shapes: { value: Exclude<OrigamiShape, "paper">; label: string }[] = [
  { value: "crane", label: "Crane" },
  { value: "butterfly", label: "Butterfly" },
  { value: "fox", label: "Fox" },
  { value: "lotus", label: "Lotus" },
  { value: "dragon", label: "Dragon" },
  { value: "boat", label: "Boat" },
];

export default function StudioPage() {
  const [mode, setMode] = useState<"free" | "guided">("free");
  const [axis, setAxis] = useState<CreaseAxis>("vertical");
  const [angle, setAngle] = useState(54);
  const [direction, setDirection] = useState<"valley" | "mountain">("valley");
  const [color, setColor] = useState(colors[0]);
  const [texture, setTexture] = useState("Premium Washi");
  const [shape, setShape] = useState<Exclude<OrigamiShape, "paper">>("crane");
  const [guideStep, setGuideStep] = useState(0);
  const [showGrid, setShowGrid] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [saved, setSaved] = useState(false);

  const reset = () => {
    setAxis("vertical");
    setAngle(54);
    setDirection("valley");
    setColor(colors[0]);
    setGuideStep(0);
    setAutoRotate(false);
  };

  const downloadFold = () => {
    const project = {
      app: "Origamoo",
      version: 1,
      mode,
      paper: { color, texture },
      freeFold: { axis, angle, direction },
      guidedFold: { shape, step: guideStep + 1 },
    };
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "my-origamoo-fold.json";
    link.click();
    URL.revokeObjectURL(url);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };

  const selectedStep = craneSteps[guideStep];

  return (
    <main className="studio-page">
      <SiteHeader studio />
      <div className="studio-layout">
        <aside className="tool-rail" aria-label="Studio tools">
          <button
            className={`tool-button ${mode === "free" ? "is-active" : ""}`}
            type="button"
            title="Free crease"
            onClick={() => setMode("free")}
          >
            <PencilRuler size={18} />
            Crease
          </button>
          <button
            className="tool-button"
            type="button"
            title="Change fold direction"
            onClick={() => setDirection((value) => (value === "valley" ? "mountain" : "valley"))}
          >
            <FlipHorizontal2 size={18} />
            Flip
          </button>
          <button
            className={`tool-button ${autoRotate ? "is-active" : ""}`}
            type="button"
            title="Auto rotate model"
            onClick={() => setAutoRotate((value) => !value)}
          >
            <RotateCw size={18} />
            Rotate
          </button>
          <div className="tool-divider" />
          <button className="tool-button" type="button" title="Reduce fold angle" onClick={() => setAngle((value) => Math.max(0, value - 15))}>
            <Undo2 size={18} />
            Undo
          </button>
          <button className="tool-button" type="button" title="Increase fold angle" onClick={() => setAngle((value) => Math.min(180, value + 15))}>
            <Redo2 size={18} />
            Redo
          </button>
          <div className="tool-rail-spacer" />
          <button
            className={`tool-button ${showGrid ? "is-active" : ""}`}
            type="button"
            title="Toggle grid"
            onClick={() => setShowGrid((value) => !value)}
          >
            <Grid3X3 size={18} />
            Grid
          </button>
        </aside>

        <section className="studio-stage" aria-label="Interactive 3D folding canvas">
          <div className="mode-switch" aria-label="Folding mode">
            <button className={mode === "free" ? "is-active" : ""} type="button" onClick={() => setMode("free")}>
              Free fold
            </button>
            <button className={mode === "guided" ? "is-active" : ""} type="button" onClick={() => setMode("guided")}>
              Guided build
            </button>
          </div>
          <OrigamiScene
            shape={mode === "free" ? "paper" : shape}
            color={color}
            progress={mode === "guided" && shape === "crane" ? guideStep / (craneSteps.length - 1) : 1}
            freeAxis={axis}
            freeAngle={angle}
            freeDirection={direction}
            showGrid={showGrid}
            autoRotate={autoRotate}
            controls
          />
          <div className="stage-caption">
            <strong>{mode === "free" ? `${axis} ${direction} fold` : `${shape} · ${guideStep + 1}/${craneSteps.length}`}</strong>
            {mode === "free"
              ? "Drag to orbit. Use the angle control to lift the active half of the sheet."
              : shape === "crane"
                ? selectedStep.short
                : "Drag to inspect the finished model, then change its paper in the panel."}
          </div>
        </section>

        <aside className="property-panel" aria-label="Paper and fold properties">
          <div className="panel-heading">
            <span>{mode === "free" ? "Independent workspace" : "Shape study"}</span>
            <h1>{mode === "free" ? "Fold properties" : "Guided model"}</h1>
          </div>

          {mode === "free" ? (
            <>
              <section className="panel-section">
                <div className="panel-label"><span>Crease axis</span></div>
                <div className="axis-options">
                  {(["vertical", "horizontal", "diagonal"] as CreaseAxis[]).map((item) => (
                    <button className={axis === item ? "is-active" : ""} key={item} type="button" onClick={() => setAxis(item)}>
                      {item}
                    </button>
                  ))}
                </div>
              </section>
              <section className="panel-section">
                <div className="panel-label">
                  <span>Fold angle</span>
                  <strong>{angle}°</strong>
                </div>
                <input
                  className="fold-range"
                  style={{ "--progress": `${(angle / 180) * 100}%` } as CSSProperties}
                  type="range"
                  min="0"
                  max="180"
                  value={angle}
                  aria-label="Fold angle"
                  onChange={(event) => setAngle(Number(event.target.value))}
                />
                <div className="range-ticks"><span>Flat</span><span>90°</span><span>Closed</span></div>
              </section>
              <section className="panel-section">
                <div className="panel-label"><span>Direction</span></div>
                <div className="fold-direction">
                  <button className={direction === "valley" ? "is-active" : ""} type="button" onClick={() => setDirection("valley")}>Valley</button>
                  <button className={direction === "mountain" ? "is-active" : ""} type="button" onClick={() => setDirection("mountain")}>Mountain</button>
                </div>
              </section>
            </>
          ) : (
            <>
              <section className="panel-section">
                <div className="panel-label"><span>Model</span></div>
                <div className="shape-options">
                  {shapes.map((item) => (
                    <button
                      className={shape === item.value ? "is-active" : ""}
                      key={item.value}
                      type="button"
                      onClick={() => {
                        setShape(item.value);
                        setGuideStep(item.value === "crane" ? 0 : craneSteps.length - 1);
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </section>
              <section className="panel-section">
                <div className="panel-label">
                  <span>{shape === "crane" ? "Lesson progress" : "Model view"}</span>
                  <strong>{shape === "crane" ? `${guideStep + 1}/${craneSteps.length}` : "Complete"}</strong>
                </div>
                {shape === "crane" ? (
                  <div className="stepper-controls">
                    <button type="button" aria-label="Previous step" disabled={guideStep === 0} onClick={() => setGuideStep((value) => value - 1)}>
                      <ChevronLeft size={17} />
                    </button>
                    <div className="stepper-dots">
                      {craneSteps.map((_, index) => <i className={index <= guideStep ? "is-done" : ""} key={index} />)}
                    </div>
                    <button type="button" aria-label="Next step" disabled={guideStep === craneSteps.length - 1} onClick={() => setGuideStep((value) => value + 1)}>
                      <ChevronRight size={17} />
                    </button>
                  </div>
                ) : (
                  <p style={{ color: "var(--muted)", fontSize: 12 }}>
                    This finished study is ready to orbit and recolor. The full lesson is coming next.
                  </p>
                )}
              </section>
            </>
          )}

          <section className="panel-section">
            <div className="panel-label"><span>Paper color</span></div>
            <div className="color-options">
              {colors.map((item) => (
                <button
                  className={`color-swatch ${color === item ? "is-active" : ""}`}
                  key={item}
                  style={{ "--swatch": item } as CSSProperties}
                  type="button"
                  aria-label={`Use ${item} paper`}
                  onClick={() => setColor(item)}
                />
              ))}
            </div>
          </section>
          <section className="panel-section">
            <label className="panel-label" htmlFor="texture"><span>Texture</span></label>
            <select className="texture-select" id="texture" value={texture} onChange={(event) => setTexture(event.target.value)}>
              <option>Premium Washi</option>
              <option>Kozo Fiber</option>
              <option>Standard Kami</option>
              <option>Recycled Pulp</option>
            </select>
          </section>

          <div className="panel-actions">
            <button className="button-primary" type="button" onClick={downloadFold}>
              <Download size={15} /> {saved ? "Fold saved" : "Save fold"}
            </button>
            <button className="button-secondary" type="button" onClick={reset}>
              Reset workspace
            </button>
          </div>
        </aside>
      </div>
    </main>
  );
}
