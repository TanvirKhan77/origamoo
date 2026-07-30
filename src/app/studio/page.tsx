"use client";

import type { CSSProperties } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FlipHorizontal2,
  Grid3X3,
  MousePointer2,
  Move3D,
  Network,
  PencilRuler,
  Redo2,
  RotateCw,
  Ruler,
  Trash2,
  Undo2,
} from "lucide-react";
import { AdvancedPaperScene, type AdvancedTool } from "@/components/AdvancedPaperScene";
import { OrigamiScene, type OrigamiShape } from "@/components/OrigamiScene";
import { SiteHeader } from "@/components/SiteHeader";
import { craneSteps } from "@/data/lessons";
import {
  FREE_FOLD_PRESETS,
  createCornerCrease,
  createSymmetricFoldOperations,
  isCornerFoldPlacement,
  type CornerFoldPlacement,
  type FreeCrease,
  type FreeCreasePoint,
  type FreeFoldOperation,
  type FreeFoldPlacement,
  type FreeFoldSide,
  type FreeSymmetryCount,
} from "@/lib/freeFold";
import {
  type CreaseGuide,
  type MeshSnapMode,
  type PaperFace,
  type PaperPoint,
  cloneFaces,
  closestFaceIdToPoint,
  createInitialPaper,
  curveAffectedFaceIds,
  curvePaperFaces,
  cutFacesAcrossCrease,
  faceCentroid,
  faceIdsAcrossCrease,
  foldConnectedFacesAroundEdge,
  foldFacesAcrossCrease,
  moveSharedVertices,
  type PaperCurveAxis,
  type PaperCurveFocus,
  preparePaperFacesForCurve,
  snapPointToMesh,
  splitFacesAtPoint,
  subdivideFaceAt,
  symmetricFaceIds,
  symmetricPaperPoints,
  uniqueVertices,
} from "@/lib/paperMesh";
import {
  applyFreeFoldOperationsToFaces,
  focusedFaceIdsForOperations,
  freeFoldOperationsToFaces,
} from "@/lib/studioBuild";

type StudioMode = "free" | "guided" | "advanced";
type MeshCornerEdit = {
  mode: StudioMode;
  baseFaces: PaperFace[];
  placement: CornerFoldPlacement;
  ratio: number;
  side: FreeFoldSide;
  angle: number;
  direction: "valley" | "mountain";
  symmetryCount: FreeSymmetryCount;
};
type PaperSize = {
  width: number;
  height: number;
};

const colors = ["#f2eee5", "#b21e2b", "#b88624", "#35404a", "#c8765d"];
const MAX_FREE_FOLDS = 32;
const STUDIO_STORAGE_KEY = "origamoo.studio.v7";
const DEFAULT_PAPER_SIZE: PaperSize = { width: 20, height: 20 };
const PAPER_SIZE_PRESETS: { label: string; size: PaperSize }[] = [
  { label: "Square", size: { width: 20, height: 20 } },
  { label: "A4", size: { width: 21, height: 29.7 } },
  { label: "Letter", size: { width: 21.6, height: 27.9 } },
  { label: "Small", size: { width: 15, height: 15 } },
];
const freeFoldPlacements = Object.keys(FREE_FOLD_PRESETS) as Exclude<FreeFoldPlacement, "custom">[];
const cornerFoldPlacements: CornerFoldPlacement[] = ["corner-nw", "corner-ne", "corner-sw", "corner-se"];
const clampCornerEdgeRatio = (ratio: number) => Math.round(Math.min(0.95, Math.max(0.05, ratio)) * 100) / 100;
const shapes: { value: Exclude<OrigamiShape, "paper">; label: string }[] = [
  { value: "crane", label: "Crane" },
  { value: "butterfly", label: "Butterfly" },
  { value: "fox", label: "Fox" },
  { value: "lotus", label: "Lotus" },
  { value: "dragon", label: "Dragon" },
  { value: "boat", label: "Boat" },
  { value: "rabbit", label: "Rabbit" },
  { value: "elephant", label: "Elephant" },
  { value: "frog", label: "Frog" },
  { value: "star", label: "Star" },
  { value: "heart", label: "Heart" },
  { value: "penguin", label: "Penguin" },
];

const toolHelp: Record<AdvancedTool, string> = {
  select: "Select a face and hinge edge. The connected flap follows the preview and folds with it without opening gaps.",
  subdivide: "Click anywhere inside a face to insert a vertex at that exact point and split the face into three smaller facets.",
  crease: "Click two surface points to draw a custom crease, then choose which side should fold around it.",
  curve: "Click anywhere on the sheet to place a local bend, or use a center or corner shortcut, then control its axis, spread, and depth.",
  vertex: "Select one or two vertex handles, then move the complete selection together along X, Y, or Z.",
  measure: "Place two snapped points to measure true 3D distance, paper-plane angle, and vertical rise angle.",
  corner: "Focus a corner region, move its crease, and preview or apply the fold without losing editability.",
  delete: "Cut a face away. Symmetry mode repeats the same cut evenly around the paper center.",
};

function createCornerOperations({
  groupId,
  placement,
  ratio,
  side,
  angle,
  direction,
  symmetryCount,
}: {
  groupId: string;
  placement: CornerFoldPlacement;
  ratio: number;
  side: FreeFoldSide;
  angle: number;
  direction: "valley" | "mountain";
  symmetryCount: FreeSymmetryCount;
}) {
  return createSymmetricFoldOperations({
    id: groupId,
    groupId,
    placement,
    cornerEdgeRatio: ratio,
    symmetryCount,
    crease: createCornerCrease(placement, ratio),
    side,
    angle,
    direction,
    label: FREE_FOLD_PRESETS[placement].label,
  }, symmetryCount);
}

function operationGuide(operation: FreeFoldOperation, index: number): CreaseGuide {
  return {
    id: `${operation.id}-visible-guide-${index}`,
    start: [operation.crease[0][0], 0.025, operation.crease[0][1]],
    end: [operation.crease[1][0], 0.025, operation.crease[1][1]],
  };
}

export default function StudioPage() {
  const [mode, setMode] = useState<StudioMode>("free");
  const [freePlacement, setFreePlacement] = useState<FreeFoldPlacement>("center-vertical");
  const [freeCrease, setFreeCrease] = useState<FreeCrease | null>(FREE_FOLD_PRESETS["center-vertical"].crease);
  const [freeFoldSide, setFreeFoldSide] = useState<FreeFoldSide>("A");
  const [symmetryCount, setSymmetryCount] = useState<FreeSymmetryCount>(1);
  const [cornerEdgeRatio, setCornerEdgeRatio] = useState(0.5);
  const [precisionCornerPlacement, setPrecisionCornerPlacement] = useState<CornerFoldPlacement>("corner-ne");
  const [freeCreaseDraftStart, setFreeCreaseDraftStart] = useState<FreeCreasePoint | null>(null);
  const [freeDrawing, setFreeDrawing] = useState(false);
  const [freeNotice, setFreeNotice] = useState("Choose a fold location or draw a crease anywhere on the paper.");
  const [freeFolds, setFreeFolds] = useState<FreeFoldOperation[]>([]);
  const [freeFoldRedoStack, setFreeFoldRedoStack] = useState<FreeFoldOperation[]>([]);
  const [editingFreeCornerGroupId, setEditingFreeCornerGroupId] = useState<string | null>(null);
  const [angle, setAngle] = useState(54);
  const [direction, setDirection] = useState<"valley" | "mountain">("valley");
  const [color, setColor] = useState(colors[0]);
  const [texture, setTexture] = useState("Premium Washi");
  const [shape, setShape] = useState<Exclude<OrigamiShape, "paper">>("crane");
  const [guideStep, setGuideStep] = useState(0);
  const [showGrid, setShowGrid] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [saved, setSaved] = useState(false);
  const [persistenceReady, setPersistenceReady] = useState(false);
  const [localSaveStatus, setLocalSaveStatus] = useState<"loading" | "saved" | "error">("loading");
  const [pendingMode, setPendingMode] = useState<StudioMode | null>(null);
  const [meshBuildMode, setMeshBuildMode] = useState<StudioMode | null>(null);
  const [meshCornerEdit, setMeshCornerEdit] = useState<MeshCornerEdit | null>(null);
  const [surfaceTool, setSurfaceTool] = useState<"corner" | "curve" | "vertex">("corner");
  const [curveAxis, setCurveAxis] = useState<PaperCurveAxis>("x");
  const [curveAmount, setCurveAmount] = useState(0);
  const [curveFocus, setCurveFocus] = useState<PaperCurveFocus>([0, 0]);
  const [curveSpread, setCurveSpread] = useState(1);
  const [paperSize, setPaperSize] = useState<PaperSize>(DEFAULT_PAPER_SIZE);
  const [paperSizeDraft, setPaperSizeDraft] = useState<PaperSize>(DEFAULT_PAPER_SIZE);
  const [paperSizeConfirmed, setPaperSizeConfirmed] = useState(false);
  const [paperSizeDialogOpen, setPaperSizeDialogOpen] = useState(false);

  const [guidedCornerEditing, setGuidedCornerEditing] = useState(false);
  const [guidedCornerPlacement, setGuidedCornerPlacement] = useState<CornerFoldPlacement>("corner-ne");
  const [guidedCornerRatio, setGuidedCornerRatio] = useState(0.5);
  const [guidedFoldSide, setGuidedFoldSide] = useState<FreeFoldSide>("A");
  const [guidedCornerAngle, setGuidedCornerAngle] = useState(54);
  const [guidedDirection, setGuidedDirection] = useState<"valley" | "mountain">("valley");
  const [guidedCornerFolds, setGuidedCornerFolds] = useState<FreeFoldOperation[]>([]);
  const [guidedNotice, setGuidedNotice] = useState("The next affected region is highlighted on the model.");

  const [faces, setFaces] = useState<PaperFace[]>(createInitialPaper);
  const [creases, setCreases] = useState<CreaseGuide[]>([]);
  const [creaseDraftStart, setCreaseDraftStart] = useState<PaperPoint | null>(null);
  const [advancedTool, setAdvancedTool] = useState<AdvancedTool>("subdivide");
  const [selectedFaceId, setSelectedFaceId] = useState<string | null>("face-1");
  const [selectedVertices, setSelectedVertices] = useState<PaperPoint[]>([]);
  const [hingeEdge, setHingeEdge] = useState(0);
  const [meshAngle, setMeshAngle] = useState(0);
  const [foldSide, setFoldSide] = useState<"A" | "B">("A");
  const [snapMode, setSnapMode] = useState<MeshSnapMode>("grid");
  const [snapStep, setSnapStep] = useState(0.25);
  const [measurementStart, setMeasurementStart] = useState<PaperPoint | null>(null);
  const [measurementEnd, setMeasurementEnd] = useState<PaperPoint | null>(null);
  const [undoStack, setUndoStack] = useState<PaperFace[][]>([]);
  const [redoStack, setRedoStack] = useState<PaperFace[][]>([]);
  const [editorNotice, setEditorNotice] = useState("Click anywhere on the paper to add your first local subdivision.");
  const faceId = useRef(3);
  const creaseId = useRef(1);
  const freeFoldId = useRef(1);
  const guidedFoldId = useRef(1);

  const selectedStep = craneSteps[guideStep];
  const selectedFace = faces.find((face) => face.id === selectedFaceId) ?? null;
  const latestCrease = creases.at(-1) ?? null;
  const vertexCount = uniqueVertices(faces).length;
  const paperScale = useMemo<[number, number]>(() => {
    const longestSide = Math.max(paperSize.width, paperSize.height);
    return [paperSize.width / longestSide, paperSize.height / longestSide];
  }, [paperSize]);
  const curvePreparedFaces = useMemo(() => preparePaperFacesForCurve(faces), [faces]);
  const curvedPreviewFaces = useMemo(
    () => curvePaperFaces(
      curvePreparedFaces,
      curveAxis,
      curveAmount,
      curveFocus,
      curveSpread,
    ),
    [curveAmount, curveAxis, curveFocus, curvePreparedFaces, curveSpread],
  );
  const curveFocusedFaceIds = useMemo(
    () => curveAffectedFaceIds(curvePreparedFaces, curveAxis, curveFocus, curveSpread),
    [curveAxis, curveFocus, curvePreparedFaces, curveSpread],
  );
  const paperBounds = useMemo(() => {
    const vertices = uniqueVertices(faces).map(({ point }) => point);
    if (vertices.length === 0) return { minimumX: -2, maximumX: 2, minimumZ: -2, maximumZ: 2 };
    return {
      minimumX: Math.min(...vertices.map((point) => point[0])),
      maximumX: Math.max(...vertices.map((point) => point[0])),
      minimumZ: Math.min(...vertices.map((point) => point[2])),
      maximumZ: Math.max(...vertices.map((point) => point[2])),
    };
  }, [faces]);
  const curveFocusPresets: { label: string; point: PaperCurveFocus }[] = [
    {
      label: "Center",
      point: [
        (paperBounds.minimumX + paperBounds.maximumX) * 0.5,
        (paperBounds.minimumZ + paperBounds.maximumZ) * 0.5,
      ],
    },
    { label: "Top left", point: [paperBounds.minimumX, paperBounds.minimumZ] },
    { label: "Top right", point: [paperBounds.maximumX, paperBounds.minimumZ] },
    { label: "Bottom left", point: [paperBounds.minimumX, paperBounds.maximumZ] },
    { label: "Bottom right", point: [paperBounds.maximumX, paperBounds.maximumZ] },
  ];
  const selectedVertexFaceIds = useMemo(
    () => faces
      .filter((face) => face.vertices.some((vertex) =>
        selectedVertices.some((selected) =>
          Math.hypot(vertex[0] - selected[0], vertex[1] - selected[1], vertex[2] - selected[2]) < 0.0005,
        ),
      ))
      .map((face) => face.id),
    [faces, selectedVertices],
  );
  const selectedSymmetryFaceIds = useMemo(
    () => selectedFaceId ? symmetricFaceIds(faces, selectedFaceId, symmetryCount) : [],
    [faces, selectedFaceId, symmetryCount],
  );
  const freeFoldLabel = freePlacement === "custom" ? "Custom crease" : FREE_FOLD_PRESETS[freePlacement].label;
  const precisionCornerCrease = useMemo(
    () => createCornerCrease(precisionCornerPlacement, cornerEdgeRatio),
    [cornerEdgeRatio, precisionCornerPlacement],
  );
  const precisionCornerGuides = useMemo<CreaseGuide[]>(() =>
    createSymmetricFoldOperations({
      id: "precision-corner-cut",
      crease: precisionCornerCrease,
      side: "A",
      angle: 0,
      direction: "valley",
      label: "Adjustable corner cut",
    }, symmetryCount).map((operation, index) => ({
      id: `${operation.id}-guide-${index + 1}`,
      start: [operation.crease[0][0], 0.025, operation.crease[0][1]],
      end: [operation.crease[1][0], 0.025, operation.crease[1][1]],
    })),
    [precisionCornerCrease, symmetryCount],
  );
  const freePreviewFolds = useMemo<FreeFoldOperation[]>(() => freeCrease
    ? createSymmetricFoldOperations({
        id: "free-fold-preview",
        crease: freeCrease,
        side: freeFoldSide,
        angle,
        direction,
        label: freeFoldLabel,
      }, symmetryCount)
    : [], [angle, direction, freeCrease, freeFoldLabel, freeFoldSide, symmetryCount]);
  const precisionCornerOperations = useMemo(
    () => createCornerOperations({
      groupId: "precision-corner-preview",
      placement: precisionCornerPlacement,
      ratio: cornerEdgeRatio,
      side: "A",
      angle: meshAngle,
      direction,
      symmetryCount,
    }),
    [cornerEdgeRatio, direction, meshAngle, precisionCornerPlacement, symmetryCount],
  );
  const guidedCornerCrease = useMemo(
    () => createCornerCrease(guidedCornerPlacement, guidedCornerRatio),
    [guidedCornerPlacement, guidedCornerRatio],
  );
  const guidedPreviewFolds = useMemo(
    () => createCornerOperations({
      groupId: "guided-corner-preview",
      placement: guidedCornerPlacement,
      ratio: guidedCornerRatio,
      side: guidedFoldSide,
      angle: guidedCornerAngle,
      direction: guidedDirection,
      symmetryCount: 1,
    }),
    [guidedCornerAngle, guidedCornerPlacement, guidedCornerRatio, guidedDirection, guidedFoldSide],
  );
  const freeMeshPreviewFaces = useMemo(
    () => meshBuildMode === "free"
      ? applyFreeFoldOperationsToFaces(faces, freePreviewFolds)
      : faces,
    [faces, freePreviewFolds, meshBuildMode],
  );
  const guidedMeshPreviewFaces = useMemo(
    () => meshBuildMode === "guided"
      ? meshCornerEdit?.mode === "guided"
        ? faces
        : applyFreeFoldOperationsToFaces(faces, guidedPreviewFolds)
      : faces,
    [faces, guidedPreviewFolds, meshBuildMode, meshCornerEdit?.mode],
  );
  const precisionCornerPreviewFaces = useMemo(
    () => advancedTool === "corner" && meshCornerEdit?.mode !== "advanced"
      ? applyFreeFoldOperationsToFaces(faces, precisionCornerOperations)
      : faces,
    [advancedTool, faces, meshCornerEdit?.mode, precisionCornerOperations],
  );
  const freeFocusedFaceIds = useMemo(
    () => meshBuildMode === "free"
      ? focusedFaceIdsForOperations(faces, freePreviewFolds)
      : [],
    [faces, freePreviewFolds, meshBuildMode],
  );
  const guidedFocusedFaceIds = useMemo(
    () => meshBuildMode === "guided"
      ? focusedFaceIdsForOperations(faces, guidedPreviewFolds)
      : [],
    [faces, guidedPreviewFolds, meshBuildMode],
  );
  const advancedFocusedFaceIds = useMemo(() => {
    if (advancedTool === "corner" || advancedTool === "delete") {
      return focusedFaceIdsForOperations(faces, precisionCornerOperations);
    }
    if (advancedTool !== "crease" || !latestCrease) return [];
    const starts = symmetricPaperPoints(latestCrease.start, symmetryCount);
    const ends = symmetricPaperPoints(latestCrease.end, symmetryCount);
    const focused = new Set<string>();
    starts.forEach((start, index) => {
      faceIdsAcrossCrease(
        faces,
        { id: `${latestCrease.id}-focus-${index}`, start, end: ends[index] },
        foldSide,
      ).forEach((faceId) => focused.add(faceId));
    });
    return [...focused];
  }, [advancedTool, faces, foldSide, latestCrease, precisionCornerOperations, symmetryCount]);
  const measurementStats = useMemo(() => {
    if (!measurementStart || !measurementEnd) return null;
    const deltaX = measurementEnd[0] - measurementStart[0];
    const deltaY = measurementEnd[1] - measurementStart[1];
    const deltaZ = measurementEnd[2] - measurementStart[2];
    const planarDistance = Math.hypot(deltaX, deltaZ);
    const rawPlanarAngle = Math.atan2(deltaZ, deltaX) * 180 / Math.PI;
    return {
      length: Math.hypot(deltaX, deltaY, deltaZ),
      planarAngle: (rawPlanarAngle + 360) % 180,
      riseAngle: Math.abs(Math.atan2(deltaY, planarDistance) * 180 / Math.PI),
    };
  }, [measurementEnd, measurementStart]);

  useEffect(() => {
    const restoreTimer = window.setTimeout(() => {
      try {
      const raw = window.localStorage.getItem(STUDIO_STORAGE_KEY);
      if (!raw) {
        setPaperSizeDialogOpen(true);
        setPersistenceReady(true);
        return;
      }
      const project = JSON.parse(raw) as Record<string, unknown>;
      if (project.version !== 7) {
        setPaperSizeDialogOpen(true);
        setPersistenceReady(true);
        return;
      }

      if (project.mode === "free" || project.mode === "advanced" || project.mode === "guided") setMode(project.mode);
      if (project.meshBuildMode === "free" || project.meshBuildMode === "guided") setMeshBuildMode(project.meshBuildMode);
      if (typeof project.color === "string") setColor(project.color);
      if (typeof project.texture === "string") setTexture(project.texture);
      if (typeof project.showGrid === "boolean") setShowGrid(project.showGrid);
      if (typeof project.autoRotate === "boolean") setAutoRotate(project.autoRotate);
      if (project.direction === "valley" || project.direction === "mountain") setDirection(project.direction);
      if (typeof project.symmetryCount === "number" && [1, 2, 4, 8].includes(project.symmetryCount)) {
        setSymmetryCount(project.symmetryCount as FreeSymmetryCount);
      }
      if (typeof project.cornerEdgeRatio === "number") setCornerEdgeRatio(clampCornerEdgeRatio(project.cornerEdgeRatio));
      const storedPaperSize = project.paperSize as Record<string, unknown> | undefined;
      if (
        storedPaperSize &&
        typeof storedPaperSize.width === "number" &&
        typeof storedPaperSize.height === "number"
      ) {
        const restoredSize = {
          width: Math.min(100, Math.max(5, storedPaperSize.width)),
          height: Math.min(100, Math.max(5, storedPaperSize.height)),
        };
        setPaperSize(restoredSize);
        setPaperSizeDraft(restoredSize);
        setPaperSizeConfirmed(true);
      } else {
        setPaperSizeDialogOpen(true);
      }

      const free = project.free as Record<string, unknown> | undefined;
      if (free) {
        if (typeof free.placement === "string" && (free.placement === "custom" || free.placement in FREE_FOLD_PRESETS)) {
          setFreePlacement(free.placement as FreeFoldPlacement);
        }
        if (free.crease === null || Array.isArray(free.crease)) setFreeCrease(free.crease as FreeCrease | null);
        if (free.side === "A" || free.side === "B") setFreeFoldSide(free.side);
        if (typeof free.angle === "number") setAngle(free.angle);
        if (Array.isArray(free.folds)) setFreeFolds(free.folds as FreeFoldOperation[]);
        if (Array.isArray(free.redo)) setFreeFoldRedoStack(free.redo as FreeFoldOperation[]);
        if (typeof free.editingCornerGroupId === "string" || free.editingCornerGroupId === null) {
          setEditingFreeCornerGroupId(free.editingCornerGroupId as string | null);
        }
      }

      const guided = project.guided as Record<string, unknown> | undefined;
      if (guided) {
        if (typeof guided.shape === "string" && shapes.some((item) => item.value === guided.shape)) {
          setShape(guided.shape as Exclude<OrigamiShape, "paper">);
        }
        if (typeof guided.step === "number") setGuideStep(Math.max(0, Math.min(craneSteps.length - 1, guided.step)));
        if (typeof guided.cornerEditing === "boolean") setGuidedCornerEditing(guided.cornerEditing);
        if (typeof guided.cornerPlacement === "string" && isCornerFoldPlacement(guided.cornerPlacement as FreeFoldPlacement)) {
          setGuidedCornerPlacement(guided.cornerPlacement as CornerFoldPlacement);
        }
        if (typeof guided.cornerRatio === "number") setGuidedCornerRatio(clampCornerEdgeRatio(guided.cornerRatio));
        if (guided.side === "A" || guided.side === "B") setGuidedFoldSide(guided.side);
        if (typeof guided.angle === "number") setGuidedCornerAngle(guided.angle);
        if (guided.direction === "valley" || guided.direction === "mountain") setGuidedDirection(guided.direction);
        if (Array.isArray(guided.folds)) setGuidedCornerFolds(guided.folds as FreeFoldOperation[]);
      }

      const precision = project.precision as Record<string, unknown> | undefined;
      if (precision) {
        if (Array.isArray(precision.faces) && precision.faces.length > 0) setFaces(precision.faces as PaperFace[]);
        if (Array.isArray(precision.creases)) setCreases(precision.creases as CreaseGuide[]);
        if (typeof precision.selectedFaceId === "string" || precision.selectedFaceId === null) {
          setSelectedFaceId(precision.selectedFaceId as string | null);
        }
        if (typeof precision.tool === "string" && precision.tool in toolHelp) setAdvancedTool(precision.tool as AdvancedTool);
        if (typeof precision.hingeEdge === "number") setHingeEdge(precision.hingeEdge);
        if (typeof precision.meshAngle === "number") setMeshAngle(precision.meshAngle);
        if (precision.foldSide === "A" || precision.foldSide === "B") setFoldSide(precision.foldSide);
        if (precision.snapMode === "off" || precision.snapMode === "grid" || precision.snapMode === "vertex" || precision.snapMode === "edge") {
          setSnapMode(precision.snapMode);
        }
        if (typeof precision.snapStep === "number") setSnapStep(precision.snapStep);
        if (typeof precision.cornerPlacement === "string" && isCornerFoldPlacement(precision.cornerPlacement as FreeFoldPlacement)) {
          setPrecisionCornerPlacement(precision.cornerPlacement as CornerFoldPlacement);
        }
      }
      if (project.meshCornerEdit && typeof project.meshCornerEdit === "object") {
        setMeshCornerEdit(project.meshCornerEdit as MeshCornerEdit);
      }
      const shaping = project.shaping as Record<string, unknown> | undefined;
      if (shaping) {
        if (shaping.surfaceTool === "corner" || shaping.surfaceTool === "curve" || shaping.surfaceTool === "vertex") {
          setSurfaceTool(shaping.surfaceTool);
        }
        if (shaping.curveAxis === "x" || shaping.curveAxis === "z") setCurveAxis(shaping.curveAxis);
        if (typeof shaping.curveAmount === "number") setCurveAmount(shaping.curveAmount);
        if (
          Array.isArray(shaping.curveFocus) &&
          shaping.curveFocus.length === 2 &&
          shaping.curveFocus.every((value) => typeof value === "number")
        ) {
          setCurveFocus(shaping.curveFocus as PaperCurveFocus);
        }
        if (typeof shaping.curveSpread === "number") {
          setCurveSpread(Math.min(2, Math.max(0.4, shaping.curveSpread)));
        }
        if (Array.isArray(shaping.selectedVertices)) {
          setSelectedVertices((shaping.selectedVertices as PaperPoint[]).slice(0, 2));
        }
      }

      const savedFaces = (precision?.faces as PaperFace[] | undefined) ?? [];
      const maxFaceId = savedFaces.reduce((max, face) => {
        const match = face.id.match(/(\d+)(?!.*\d)/);
        return Math.max(max, match ? Number(match[1]) : 0);
      }, 2);
      faceId.current = maxFaceId + 1;
      creaseId.current = ((precision?.creases as CreaseGuide[] | undefined)?.length ?? 0) + 1;
      freeFoldId.current = ((free?.folds as FreeFoldOperation[] | undefined)?.length ?? 0) + 1;
      guidedFoldId.current = ((guided?.folds as FreeFoldOperation[] | undefined)?.length ?? 0) + 1;
      setLocalSaveStatus("saved");
      } catch {
        setLocalSaveStatus("error");
        setPaperSizeDialogOpen(true);
      } finally {
        setPersistenceReady(true);
      }
    }, 0);
    return () => window.clearTimeout(restoreTimer);
  }, []);

  useEffect(() => {
    if (!persistenceReady || !paperSizeConfirmed) return;
    try {
      window.localStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify({
        version: 7,
        mode,
        meshBuildMode,
        meshCornerEdit,
        paperSize,
        shaping: {
          surfaceTool,
          curveAxis,
          curveAmount,
          curveFocus,
          curveSpread,
          selectedVertices,
        },
        color,
        texture,
        showGrid,
        autoRotate,
        direction,
        symmetryCount,
        cornerEdgeRatio,
        free: {
          placement: freePlacement,
          crease: freeCrease,
          side: freeFoldSide,
          angle,
          folds: freeFolds,
          redo: freeFoldRedoStack,
          editingCornerGroupId: editingFreeCornerGroupId,
        },
        guided: {
          shape,
          step: guideStep,
          cornerEditing: guidedCornerEditing,
          cornerPlacement: guidedCornerPlacement,
          cornerRatio: guidedCornerRatio,
          side: guidedFoldSide,
          angle: guidedCornerAngle,
          direction: guidedDirection,
          folds: guidedCornerFolds,
        },
        precision: {
          faces,
          creases,
          selectedFaceId,
          tool: advancedTool,
          hingeEdge,
          meshAngle,
          foldSide,
          snapMode,
          snapStep,
          cornerPlacement: precisionCornerPlacement,
        },
      }));
      window.setTimeout(() => setLocalSaveStatus("saved"), 0);
    } catch {
      window.setTimeout(() => setLocalSaveStatus("error"), 0);
    }
  }, [
    advancedTool, angle, autoRotate, color, cornerEdgeRatio, creases, curveAmount,
    curveAxis, curveFocus, curveSpread, direction,
    editingFreeCornerGroupId, faces, foldSide, freeCrease, freeFoldRedoStack, freeFolds,
    freeFoldSide, freePlacement, guideStep, guidedCornerAngle, guidedCornerEditing,
    guidedCornerFolds, guidedCornerPlacement, guidedCornerRatio, guidedDirection,
    guidedFoldSide, hingeEdge, meshAngle, meshBuildMode, meshCornerEdit, mode,
    paperSize, paperSizeConfirmed, persistenceReady, precisionCornerPlacement, selectedFaceId, selectedVertices,
    shape, showGrid, snapMode, snapStep, surfaceTool, symmetryCount, texture,
  ]);

  const chooseFreeFoldPlacement = (placement: Exclude<FreeFoldPlacement, "custom">) => {
    setSurfaceTool("corner");
    setCurveAmount(0);
    setSelectedVertices([]);
    setFreePlacement(placement);
    setFreeCrease(isCornerFoldPlacement(placement)
      ? createCornerCrease(placement, cornerEdgeRatio)
      : FREE_FOLD_PRESETS[placement].crease);
    setFreeFoldSide("A");
    setFreeCreaseDraftStart(null);
    setFreeDrawing(false);
    setEditingFreeCornerGroupId(null);
    setFreeNotice(`${FREE_FOLD_PRESETS[placement].label} selected. Choose the side, direction, and angle.`);
  };

  const rebuildMeshCorner = (
    edit: MeshCornerEdit,
    changes: Partial<Omit<MeshCornerEdit, "mode" | "baseFaces">>,
  ) => {
    const next = { ...edit, ...changes };
    const operations = createCornerOperations({
      groupId: `${next.mode}-live-corner`,
      placement: next.placement,
      ratio: next.ratio,
      side: next.side,
      angle: next.angle,
      direction: next.direction,
      symmetryCount: next.symmetryCount,
    });
    setFaces(applyFreeFoldOperationsToFaces(next.baseFaces, operations));
    setMeshCornerEdit(next);
  };

  const moveCornerEdge = (ratio: number) => {
    if (mode === "free") {
      setSurfaceTool("corner");
      setCurveAmount(0);
      setSelectedVertices([]);
    }
    const nextRatio = clampCornerEdgeRatio(ratio);
    setCornerEdgeRatio(nextRatio);
    if (isCornerFoldPlacement(freePlacement)) {
      setFreeCrease(createCornerCrease(freePlacement, nextRatio));
    }
    if (editingFreeCornerGroupId) {
      setFreeFolds((folds) => {
        const selected = folds.filter((fold) => fold.groupId === editingFreeCornerGroupId);
        const source = selected[0];
        if (!source?.placement || !isCornerFoldPlacement(source.placement)) return folds;
        const replacements = createCornerOperations({
          groupId: editingFreeCornerGroupId,
          placement: source.placement,
          ratio: nextRatio,
          side: source.side,
          angle: source.angle,
          direction: source.direction,
          symmetryCount: source.symmetryCount ?? 1,
        });
        let replacementIndex = 0;
        return folds.map((fold) => {
          if (fold.groupId !== editingFreeCornerGroupId) return fold;
          const replacement = replacements[replacementIndex++];
          return replacement ? { ...replacement, id: fold.id } : fold;
        });
      });
    }
    if (meshCornerEdit?.mode === mode && mode !== "guided") {
      rebuildMeshCorner(meshCornerEdit, { ratio: nextRatio });
    }
    if (mode === "free") {
      setFreeNotice(`${editingFreeCornerGroupId ? "Committed corner updated" : "Corner edge moved"} to ${Math.round(nextRatio * 100)}% along both neighboring sides. Symmetry copies stay synchronized.`);
    } else if (mode === "advanced") {
      setEditorNotice(`Focused corner fold moved to ${Math.round(nextRatio * 100)}%. The affected region remains highlighted.`);
    }
  };

  const beginCustomFreeCrease = () => {
    setMode("free");
    setSurfaceTool("corner");
    setCurveAmount(0);
    setSelectedVertices([]);
    setFreePlacement("custom");
    setFreeCrease(null);
    setFreeFoldSide("A");
    setFreeCreaseDraftStart(null);
    setFreeDrawing(true);
    setEditingFreeCornerGroupId(null);
    setAngle(0);
    setAutoRotate(false);
    setFreeNotice("Click the first point of the crease directly on the paper.");
  };

  const handleFreePaperClick = (point: FreeCreasePoint) => {
    if (!freeDrawing) return;
    if (!freeCreaseDraftStart) {
      setFreeCreaseDraftStart(point);
      setFreeNotice("Crease start placed. Click a second point anywhere else on the paper.");
      return;
    }

    const length = Math.hypot(point[0] - freeCreaseDraftStart[0], point[1] - freeCreaseDraftStart[1]);
    if (length < 0.25) {
      setFreeNotice("Place the second point farther from the first to create a useful fold line.");
      return;
    }

    setFreeCrease([freeCreaseDraftStart, point]);
    setFreeCreaseDraftStart(null);
    setFreeDrawing(false);
    setAngle(54);
    setFreeNotice("Custom crease ready. Choose either side and adjust the fold angle.");
  };

  const applyFreeFold = () => {
    if (freeDrawing || freePreviewFolds.length === 0) {
      setFreeNotice("Finish placing the crease before applying this fold.");
      return;
    }
    if (angle === 0) {
      setFreeNotice("Choose a non-zero angle before adding this fold to the model.");
      return;
    }
    if (freeFolds.length + freePreviewFolds.length > MAX_FREE_FOLDS) {
      setFreeNotice(`This workspace supports up to ${MAX_FREE_FOLDS} committed folds for responsive editing.`);
      return;
    }

    const groupId = `free-fold-group-${freeFoldId.current++}`;
    const sourceOperations = isCornerFoldPlacement(freePlacement)
      ? createCornerOperations({
          groupId,
          placement: freePlacement,
          ratio: cornerEdgeRatio,
          side: freeFoldSide,
          angle,
          direction,
          symmetryCount,
        })
      : freePreviewFolds.map((fold) => ({ ...fold, groupId, symmetryCount }));
    const operations = sourceOperations.map((fold) => ({
      ...fold,
      id: `free-fold-${freeFoldId.current++}`,
    }));
    if (meshBuildMode === "free") {
      setUndoStack((stack) => [...stack, cloneFaces(faces)].slice(-40));
      setRedoStack([]);
      setFaces(cloneFaces(freeMeshPreviewFaces));
      if (isCornerFoldPlacement(freePlacement)) {
        setMeshCornerEdit({
          mode: "free",
          baseFaces: cloneFaces(faces),
          placement: freePlacement,
          ratio: cornerEdgeRatio,
          side: freeFoldSide,
          angle,
          direction,
          symmetryCount,
        });
      } else {
        setMeshCornerEdit(null);
      }
    }
    setFreeFolds((folds) => [...folds, ...operations]);
    setFreeFoldRedoStack([]);
    setEditingFreeCornerGroupId(isCornerFoldPlacement(freePlacement) ? groupId : null);
    setAngle(0);
    setFreeNotice(`${operations.length}-way fold committed. The affected region stays focused${isCornerFoldPlacement(freePlacement) ? " and its corner remains movable" : ""}.`);
  };

  const undoFreeFold = () => {
    const previous = freeFolds.at(-1);
    if (!previous) return;
    setFreeFolds((folds) => folds.slice(0, -1));
    setFreeFoldRedoStack((folds) => [...folds, previous].slice(-MAX_FREE_FOLDS));
    setAngle(0);
    setFreeNotice(`Removed ${previous.label}. ${freeFolds.length - 1} committed ${freeFolds.length - 1 === 1 ? "fold remains" : "folds remain"}.`);
  };

  const redoFreeFold = () => {
    const next = freeFoldRedoStack.at(-1);
    if (!next) return;
    setFreeFolds((folds) => [...folds, next].slice(-MAX_FREE_FOLDS));
    setFreeFoldRedoStack((folds) => folds.slice(0, -1));
    setAngle(0);
    setFreeNotice(`Restored ${next.label}.`);
  };

  const editFreeCornerFold = (fold: FreeFoldOperation) => {
    if (!fold.groupId || !fold.placement || !isCornerFoldPlacement(fold.placement)) return;
    setEditingFreeCornerGroupId(fold.groupId);
    setFreePlacement(fold.placement);
    setCornerEdgeRatio(fold.cornerEdgeRatio ?? 0.5);
    setFreeCrease(createCornerCrease(fold.placement, fold.cornerEdgeRatio ?? 0.5));
    setFreeFoldSide(fold.side);
    setSymmetryCount(fold.symmetryCount ?? 1);
    setDirection(fold.direction);
    setAngle(0);
    setFreeDrawing(false);
    setFreeNotice("Committed corner selected. Move the edge slider to reshape this fold; changes are saved instantly.");
  };

  const setFreeFoldSideLive = (nextSide: FreeFoldSide) => {
    setSurfaceTool("corner");
    setCurveAmount(0);
    setSelectedVertices([]);
    setFreeFoldSide(nextSide);
    if (editingFreeCornerGroupId) {
      setFreeFolds((folds) => folds.map((fold) =>
        fold.groupId === editingFreeCornerGroupId ? { ...fold, side: nextSide } : fold,
      ));
    }
    if (meshCornerEdit?.mode === "free") rebuildMeshCorner(meshCornerEdit, { side: nextSide });
    setFreeNotice(`Side ${nextSide} is focused in red and will move when the fold is applied.`);
  };

  const moveGuidedCorner = (ratio: number) => {
    setSurfaceTool("corner");
    setCurveAmount(0);
    setSelectedVertices([]);
    const nextRatio = clampCornerEdgeRatio(ratio);
    setGuidedCornerRatio(nextRatio);
    const latestGroupId = guidedCornerFolds.at(-1)?.groupId;
    if (latestGroupId) {
      setGuidedCornerFolds((folds) => folds.map((fold) => {
        if (fold.groupId !== latestGroupId) return fold;
        return {
          ...fold,
          crease: createCornerCrease(fold.placement as CornerFoldPlacement, nextRatio),
          cornerEdgeRatio: nextRatio,
        };
      }));
    }
    if (meshCornerEdit?.mode === "guided") rebuildMeshCorner(meshCornerEdit, { ratio: nextRatio });
    setGuidedNotice(`Corner moved to ${Math.round(nextRatio * 100)}%. The red region is the part that will move.`);
  };

  const setGuidedCornerAngleLive = (nextAngle: number) => {
    setGuidedCornerAngle(nextAngle);
    if (meshCornerEdit?.mode === "guided") rebuildMeshCorner(meshCornerEdit, { angle: nextAngle });
  };

  const setGuidedDirectionLive = (nextDirection: "valley" | "mountain") => {
    setGuidedDirection(nextDirection);
    if (meshCornerEdit?.mode === "guided") rebuildMeshCorner(meshCornerEdit, { direction: nextDirection });
  };

  const setGuidedSideLive = (nextSide: FreeFoldSide) => {
    setSurfaceTool("corner");
    setCurveAmount(0);
    setSelectedVertices([]);
    setGuidedFoldSide(nextSide);
    if (meshCornerEdit?.mode === "guided") rebuildMeshCorner(meshCornerEdit, { side: nextSide });
  };

  const applyGuidedCornerFold = () => {
    setSurfaceTool("corner");
    if (guidedCornerAngle === 0) {
      setGuidedNotice("Choose a non-zero angle before applying this guided corner fold.");
      return;
    }
    const groupId = `guided-corner-group-${guidedFoldId.current++}`;
    const operations = createCornerOperations({
      groupId,
      placement: guidedCornerPlacement,
      ratio: guidedCornerRatio,
      side: guidedFoldSide,
      angle: guidedCornerAngle,
      direction: guidedDirection,
      symmetryCount: 1,
    }).map((fold) => ({ ...fold, id: `guided-fold-${guidedFoldId.current++}` }));

    if (meshBuildMode === "guided") {
      setUndoStack((stack) => [...stack, cloneFaces(faces)].slice(-40));
      setRedoStack([]);
      setFaces(cloneFaces(guidedMeshPreviewFaces));
      setMeshCornerEdit({
        mode: "guided",
        baseFaces: cloneFaces(faces),
        placement: guidedCornerPlacement,
        ratio: guidedCornerRatio,
        side: guidedFoldSide,
        angle: guidedCornerAngle,
        direction: guidedDirection,
        symmetryCount: 1,
      });
    }
    setGuidedCornerFolds((folds) => [...folds, ...operations]);
    if (meshBuildMode !== "guided") setGuidedCornerAngle(0);
    setGuidedNotice("Guided corner applied. Its handles remain live—move the slider to revise the committed fold.");
  };

  const setPrecisionCornerAngle = (nextAngle: number) => {
    setMeshAngle(nextAngle);
    if (meshCornerEdit?.mode === "advanced") rebuildMeshCorner(meshCornerEdit, { angle: nextAngle });
  };

  const setPrecisionCornerDirection = (nextDirection: "valley" | "mountain") => {
    setDirection(nextDirection);
    if (meshCornerEdit?.mode === "advanced") rebuildMeshCorner(meshCornerEdit, { direction: nextDirection });
  };

  const setTool = (tool: AdvancedTool) => {
    setAdvancedTool(tool);
    setMeshAngle(tool === "corner" && meshCornerEdit?.mode === "advanced" ? meshCornerEdit.angle : 0);
    if (tool !== "crease") setCreaseDraftStart(null);
    if (tool !== "vertex") setSelectedVertices([]);
    if (tool !== "curve") setCurveAmount(0);
    setEditorNotice(toolHelp[tool]);
  };

  const commitFaces = (nextFaces: PaperFace[], notice: string) => {
    setUndoStack((stack) => [...stack, cloneFaces(faces)].slice(-40));
    setRedoStack([]);
    setFaces(cloneFaces(nextFaces));
    setMeshCornerEdit(null);
    setEditorNotice(notice);
  };

  const undoMesh = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack.at(-1)!;
    setRedoStack((stack) => [...stack, cloneFaces(faces)].slice(-40));
    setFaces(cloneFaces(previous));
    setUndoStack((stack) => stack.slice(0, -1));
    setSelectedFaceId(null);
    setSelectedVertices([]);
    setMeshAngle(0);
    setMeasurementStart(null);
    setMeasurementEnd(null);
    setMeshCornerEdit(null);
    setEditorNotice("Undid the previous mesh edit.");
  };

  const redoMesh = () => {
    if (redoStack.length === 0) return;
    const next = redoStack.at(-1)!;
    setUndoStack((stack) => [...stack, cloneFaces(faces)].slice(-40));
    setFaces(cloneFaces(next));
    setRedoStack((stack) => stack.slice(0, -1));
    setSelectedFaceId(null);
    setSelectedVertices([]);
    setMeshAngle(0);
    setMeasurementStart(null);
    setMeasurementEnd(null);
    setMeshCornerEdit(null);
    setEditorNotice("Restored the next mesh edit.");
  };

  const subdivideAtPoint = (source: PaperFace, point: PaperPoint) => {
    if (faces.length >= 180) {
      setEditorNotice("This prototype caps the mesh at 180 faces to keep the 3D editor responsive.");
      return;
    }
    const targets = symmetricPaperPoints(point, symmetryCount);
    const visitedPoints = new Set<string>();
    let nextFaces = faces;
    const createdFaceIds: string[] = [];
    let splitFaceCount = 0;

    targets.forEach((target, index) => {
      const key = target.map((value) => value.toFixed(4)).join(":");
      if (visitedPoints.has(key) || nextFaces.length >= 180) return;
      visitedPoints.add(key);
      const targetFaceId = index === 0 && nextFaces.some((face) => face.id === source.id)
        ? source.id
        : closestFaceIdToPoint(nextFaces, target);
      if (!targetFaceId) return;
      const result = splitFacesAtPoint(nextFaces, targetFaceId, target, () => `face-${faceId.current++}`);
      if (!result || result.faces.length > 180) return;
      nextFaces = result.faces;
      createdFaceIds.push(...result.createdFaceIds);
      splitFaceCount += result.splitFaceCount;
    });

    if (createdFaceIds.length === 0) {
      setEditorNotice("Choose a point farther from an existing edge or vertex to create a useful subdivision.");
      return;
    }
    commitFaces(
      nextFaces,
      `Split ${splitFaceCount} ${splitFaceCount === 1 ? "face" : "symmetric faces"} with ${snapMode} snapping at ${snapStep.toFixed(2)} units.`,
    );
    setSelectedFaceId(createdFaceIds[0]);
  };

  const toggleVertexSelection = (point: PaperPoint) => {
    setSelectedVertices((current) => {
      const selectedIndex = current.findIndex((selected) =>
        Math.hypot(selected[0] - point[0], selected[1] - point[1], selected[2] - point[2]) < 0.0005,
      );
      if (selectedIndex >= 0) return current.filter((_, index) => index !== selectedIndex);
      if (current.length < 2) return [...current, [...point] as PaperPoint];
      return [current[1], [...point] as PaperPoint];
    });
    const notice = "Select up to two handles. Red is vertex 1, indigo is vertex 2; both move together.";
    if (mode === "free") setFreeNotice(notice);
    else if (mode === "guided") setGuidedNotice(notice);
    else setEditorNotice(notice);
  };

  const placeCurveFocus = (point: PaperPoint | PaperCurveFocus, label = "Selected point") => {
    const nextFocus: PaperCurveFocus = [point[0], point.length === 2 ? point[1] : point[2]];
    setCurveFocus(nextFocus);
    const notice = `${label} is the bend focus at X ${nextFocus[0].toFixed(2)}, Z ${nextFocus[1].toFixed(2)}. Adjust spread and depth for the affected region.`;
    if (mode === "free") setFreeNotice(notice);
    else if (mode === "guided") setGuidedNotice(notice);
    else setEditorNotice(notice);
  };

  const handleAdvancedFaceClick = (clickedFaceId: string, point: PaperPoint) => {
    if (advancedTool === "curve") {
      placeCurveFocus(point, "Clicked paper point");
      return;
    }
    const source = faces.find((face) => face.id === clickedFaceId);
    if (!source) return;
    const snappedPoint = snapPointToMesh(point, faces, snapMode, snapStep);

    if (advancedTool === "subdivide") {
      subdivideAtPoint(source, snappedPoint);
      return;
    }
    if (advancedTool === "delete") {
      const targetIds = new Set(symmetricFaceIds(faces, clickedFaceId, symmetryCount));
      commitFaces(
        faces.filter((face) => !targetIds.has(face.id)),
        `Cut ${targetIds.size} ${targetIds.size === 1 ? "face" : "symmetric faces"}. Undo restores the removed paper.`,
      );
      setSelectedFaceId(null);
      setSelectedVertices([]);
      return;
    }
    if (advancedTool === "crease") {
      if (!creaseDraftStart) {
        setCreaseDraftStart(snappedPoint);
        setEditorNotice("Crease start placed. Click a second point anywhere on the paper.");
        return;
      }
      const length = Math.hypot(
        snappedPoint[0] - creaseDraftStart[0],
        snappedPoint[1] - creaseDraftStart[1],
        snappedPoint[2] - creaseDraftStart[2],
      );
      if (length < 0.2) {
        setEditorNotice("The second crease point needs to be farther from the first.");
        return;
      }
      setCreases((items) => [
        ...items,
        { id: `crease-${creaseId.current++}`, start: creaseDraftStart, end: snappedPoint },
      ]);
      setCreaseDraftStart(null);
      setEditorNotice("Custom crease created. Set its angle and side, then apply the region fold.");
      return;
    }
    if (advancedTool === "measure") {
      if (!measurementStart || measurementEnd) {
        setMeasurementStart(snappedPoint);
        setMeasurementEnd(null);
        setEditorNotice("Ruler start placed. Click a second snapped point to measure distance and angles.");
      } else {
        setMeasurementEnd(snappedPoint);
        setEditorNotice("Measurement complete. Distance and angle results are shown in the properties panel.");
      }
      return;
    }
    if (advancedTool === "vertex") {
      const nearest = source.vertices.reduce((best, candidate) => {
        const bestDistance = Math.hypot(best[0] - snappedPoint[0], best[1] - snappedPoint[1], best[2] - snappedPoint[2]);
        const candidateDistance = Math.hypot(
          candidate[0] - snappedPoint[0],
          candidate[1] - snappedPoint[1],
          candidate[2] - snappedPoint[2],
        );
        return candidateDistance < bestDistance ? candidate : best;
      });
      toggleVertexSelection([...nearest]);
      return;
    }

    setSelectedFaceId(clickedFaceId);
    setEditorNotice(`Selected ${clickedFaceId}. Red, indigo, and saffron mark hinge edges A, B, and C.`);
  };

  const applyFaceFold = () => {
    if (!selectedFace || meshAngle === 0) {
      setEditorNotice("Select a face and choose a non-zero angle before applying the hinge fold.");
      return;
    }
    const degrees = meshAngle * (direction === "valley" ? 1 : -1);
    const targetFaceIds = symmetricFaceIds(faces, selectedFace.id, symmetryCount);
    const foldedFaceIds = new Set<string>();
    const nextFaces = targetFaceIds.reduce((currentFaces, targetFaceId) => {
      const result = foldConnectedFacesAroundEdge(currentFaces, targetFaceId, hingeEdge, degrees);
      result.foldedFaceIds.forEach((faceId) => foldedFaceIds.add(faceId));
      return result.faces;
    }, faces);
    if (foldedFaceIds.size === 0) {
      setEditorNotice("This hinge is too small or flat to produce a connected fold. Choose another edge.");
      return;
    }
    commitFaces(
      nextFaces,
      `Applied ${targetFaceIds.length}-way symmetry fold across ${foldedFaceIds.size} connected ${foldedFaceIds.size === 1 ? "face" : "faces"} at ${meshAngle}° with the same ratio.`,
    );
    setMeshAngle(0);
  };

  const deleteSelectedFace = () => {
    if (!selectedFace) {
      setEditorNotice("Select a face before removing it.");
      return;
    }
    const targetIds = new Set(symmetricFaceIds(faces, selectedFace.id, symmetryCount));
    commitFaces(
      faces.filter((face) => !targetIds.has(face.id)),
      `Cut ${targetIds.size} ${targetIds.size === 1 ? "face" : "symmetric faces"}. The surrounding facets remain editable.`,
    );
    setSelectedFaceId(null);
    setSelectedVertices([]);
    setMeshAngle(0);
  };

  const applyPrecisionCornerFold = () => {
    if (meshAngle === 0) {
      setEditorNotice("Choose a non-zero angle before applying the focused corner fold.");
      return;
    }
    const baseFaces = cloneFaces(meshCornerEdit?.mode === "advanced" ? meshCornerEdit.baseFaces : faces);
    const nextFaces = meshCornerEdit?.mode === "advanced"
      ? applyFreeFoldOperationsToFaces(baseFaces, precisionCornerOperations)
      : precisionCornerPreviewFaces;
    setUndoStack((stack) => [...stack, cloneFaces(faces)].slice(-40));
    setRedoStack([]);
    setFaces(cloneFaces(nextFaces));
    setMeshCornerEdit({
      mode: "advanced",
      baseFaces,
      placement: precisionCornerPlacement,
      ratio: cornerEdgeRatio,
      side: "A",
      angle: meshAngle,
      direction,
      symmetryCount,
    });
    setEditorNotice(`Corner folded at ${meshAngle}°. Move its edge, angle, or direction to revise it live.`);
  };

  const applySymmetricCornerCut = () => {
    let nextFaces = faces;
    let affectedFaces = 0;
    let createdFaceIds: string[] = [];

    precisionCornerGuides.forEach((guide) => {
      const result = cutFacesAcrossCrease(
        nextFaces,
        guide,
        "A",
        () => `face-${faceId.current++}`,
      );
      nextFaces = result.faces;
      affectedFaces += result.cutFaceCount;
      createdFaceIds = [...createdFaceIds, ...result.createdFaceIds];
    });

    if (affectedFaces === 0 || nextFaces.length === faces.length && createdFaceIds.length === 0) {
      setEditorNotice("The corner cut guide does not cross the current paper. Move the edge inward and try again.");
      return;
    }
    if (nextFaces.length > 180) {
      setEditorNotice("This cut would exceed the 180-face editing limit. Undo some subdivisions or use fewer symmetry copies.");
      return;
    }

    commitFaces(
      nextFaces,
      `Applied a ${symmetryCount}-way ${FREE_FOLD_PRESETS[precisionCornerPlacement].label.toLowerCase()} cut at ${Math.round(cornerEdgeRatio * 100)}% edge distance.`,
    );
    setSelectedFaceId(createdFaceIds[0] ?? nextFaces[0]?.id ?? null);
    setSelectedVertices([]);
  };

  const applyCreaseFold = () => {
    if (!latestCrease || meshAngle === 0) {
      setEditorNotice("Draw a crease and choose a non-zero angle before applying the region fold.");
      return;
    }
    const degrees = meshAngle * (direction === "valley" ? 1 : -1);
    const starts = symmetricPaperPoints(latestCrease.start, symmetryCount);
    const ends = symmetricPaperPoints(latestCrease.end, symmetryCount);
    const symmetricCreases = starts.map((start, index): CreaseGuide => ({
      id: `${latestCrease.id}-symmetry-${index + 1}`,
      start,
      end: ends[index],
    }));
    commitFaces(
      symmetricCreases.reduce(
        (currentFaces, crease) => foldFacesAcrossCrease(currentFaces, crease, degrees, foldSide),
        faces,
      ),
      `Applied ${symmetryCount}-way crease fold on side ${foldSide} at the same ${meshAngle}° ratio.`,
    );
    setMeshAngle(0);
  };

  const nudgeVertices = (delta: PaperPoint) => {
    if (selectedVertices.length === 0) return;
    const result = moveSharedVertices(faces, selectedVertices, delta);
    const notice = `Moved ${selectedVertices.length} selected ${selectedVertices.length === 1 ? "vertex" : "vertices"} by (${delta.join(", ")}).`;
    commitFaces(result.faces, notice);
    setSelectedVertices(result.points);
    if (mode === "free") setFreeNotice(notice);
    else if (mode === "guided") setGuidedNotice(notice);
  };

  const subdivideSelectedCenter = () => {
    if (!selectedFace) {
      setEditorNotice("Select a face first, then use this action to divide its center.");
      return;
    }
    subdivideAtPoint(
      selectedFace,
      snapPointToMesh(faceCentroid(selectedFace), faces, snapMode, snapStep),
    );
  };

  const subdivideAll = () => {
    if (faces.length > 55) {
      setEditorNotice("The current mesh is already dense. Continue with local point subdivisions.");
      return;
    }
    const next = faces.flatMap((face) =>
      subdivideFaceAt(
        face,
        faceCentroid(face),
        [`face-${faceId.current++}`, `face-${faceId.current++}`, `face-${faceId.current++}`],
      ) ?? [face],
    );
    commitFaces(next, `Subdivided the entire sheet into ${next.length} editable faces.`);
    setSelectedFaceId(null);
  };

  const resetWorkspace = (targetMode: StudioMode) => {
    setMeshCornerEdit(null);
    setSurfaceTool("corner");
    setCurveAxis("x");
    setCurveAmount(0);
    setCurveFocus([0, 0]);
    setCurveSpread(1);
    setSelectedVertices([]);
    if (targetMode === "advanced") {
      setMeshBuildMode(null);
      setFaces(createInitialPaper());
      setCreases([]);
      setCreaseDraftStart(null);
      setUndoStack([]);
      setRedoStack([]);
      setSelectedFaceId("face-1");
      setSelectedVertices([]);
      setMeshAngle(0);
      setAdvancedTool("subdivide");
      setSnapMode("grid");
      setSnapStep(0.25);
      setSymmetryCount(1);
      setCornerEdgeRatio(0.5);
      setPrecisionCornerPlacement("corner-ne");
      setMeasurementStart(null);
      setMeasurementEnd(null);
      setEditorNotice("Mesh reset. Click anywhere on the paper to add a local subdivision.");
      faceId.current = 3;
      creaseId.current = 1;
      return;
    }
    if (targetMode === "free") {
      setMeshBuildMode(null);
      setFreePlacement("center-vertical");
      setFreeCrease(FREE_FOLD_PRESETS["center-vertical"].crease);
      setFreeFoldSide("A");
      setSymmetryCount(1);
      setCornerEdgeRatio(0.5);
      setFreeCreaseDraftStart(null);
      setFreeDrawing(false);
      setFreeNotice("Choose a fold location or draw a crease anywhere on the paper.");
      setFreeFolds([]);
      setFreeFoldRedoStack([]);
      setEditingFreeCornerGroupId(null);
      setAngle(54);
      setDirection("valley");
      freeFoldId.current = 1;
      return;
    }
    setMeshBuildMode(null);
    setShape("crane");
    setGuideStep(0);
    setGuidedCornerEditing(false);
    setGuidedCornerPlacement("corner-ne");
    setGuidedCornerRatio(0.5);
    setGuidedFoldSide("A");
    setGuidedCornerAngle(54);
    setGuidedDirection("valley");
    setGuidedCornerFolds([]);
    setGuidedNotice("The next affected region is highlighted on the model.");
    guidedFoldId.current = 1;
  };

  const reset = () => {
    resetWorkspace(mode);
    setColor(colors[0]);
    setAutoRotate(false);
    setPaperSizeDraft(paperSize);
    setPaperSizeDialogOpen(true);
  };

  const currentBuildFaces = () => {
    if (mode === "advanced" || meshBuildMode === mode) {
      const curveIsActive = mode === "advanced" ? advancedTool === "curve" : surfaceTool === "curve";
      return cloneFaces(curveIsActive && curveAmount !== 0 ? curvedPreviewFaces : faces);
    }
    if (mode === "free") return freeFoldOperationsToFaces(freeFolds);
    if (guidedCornerEditing || guidedCornerFolds.length > 0) {
      return freeFoldOperationsToFaces(guidedCornerFolds);
    }
    const progressAngle = Math.min(165, Math.round((guideStep / Math.max(1, craneSteps.length - 1)) * 165));
    return applyFreeFoldOperationsToFaces(createInitialPaper(), [{
      id: "guided-transfer-fold",
      crease: FREE_FOLD_PRESETS.diagonal.crease,
      side: "A",
      angle: progressAngle,
      direction: "valley",
      label: `${shape} guided progress`,
    }]);
  };

  const enableSurfaceEditing = (tool: "curve" | "vertex") => {
    if (mode === "advanced") {
      if (tool === "curve") {
        const denseFaces = preparePaperFacesForCurve(faces);
        if (denseFaces.length !== faces.length) {
          setUndoStack((stack) => [...stack, cloneFaces(faces)].slice(-40));
          setRedoStack([]);
          setFaces(denseFaces);
        }
      }
      setTool(tool);
      return;
    }

    const alreadyEditable = meshBuildMode === mode;
    let editableFaces = alreadyEditable ? cloneFaces(faces) : currentBuildFaces();
    const originalFaceCount = editableFaces.length;
    if (tool === "curve") editableFaces = preparePaperFacesForCurve(editableFaces);
    const curveMeshChanged = editableFaces.length !== originalFaceCount;
    if (alreadyEditable && curveMeshChanged) {
      setUndoStack((stack) => [...stack, cloneFaces(faces)].slice(-40));
      setRedoStack([]);
    } else if (!alreadyEditable) {
      setUndoStack([]);
      setRedoStack([]);
    }
    setFaces(editableFaces.length > 0 ? editableFaces : createInitialPaper());
    setMeshBuildMode(mode);
    setSurfaceTool(tool);
    setSelectedVertices([]);
    setCurveAmount(0);
    setMeshCornerEdit(null);
    const notice = tool === "curve"
      ? "Bend shaping is active. Click anywhere on the paper, or choose a center or corner shortcut, then adjust spread and depth."
      : "Vertex shaping is active. Select one or two handles; both selected handles move together.";
    if (mode === "free") setFreeNotice(notice);
    else setGuidedNotice(notice);
  };

  const applyCurve = () => {
    if (curveAmount === 0) {
      const notice = "Move the curvature slider away from flat before applying the bend.";
      if (mode === "free") setFreeNotice(notice);
      else if (mode === "guided") setGuidedNotice(notice);
      else setEditorNotice(notice);
      return;
    }
    commitFaces(
      curvedPreviewFaces,
      `Bent the paper around X ${curveFocus[0].toFixed(2)}, Z ${curveFocus[1].toFixed(2)} along ${curveAxis.toUpperCase()} with ${curveAmount > 0 ? "convex" : "concave"} depth ${Math.abs(curveAmount).toFixed(2)}.`,
    );
    const notice = `Localized bend applied along ${curveAxis.toUpperCase()}. Continue shaping or switch to Vertices for local adjustment.`;
    if (mode === "free") setFreeNotice(notice);
    else if (mode === "guided") setGuidedNotice(notice);
    setCurveAmount(0);
  };

  const moveBuildToMode = (targetMode: StudioMode) => {
    const movedFaces = currentBuildFaces();
    setFaces(movedFaces.length > 0 ? cloneFaces(movedFaces) : createInitialPaper());
    setUndoStack([]);
    setRedoStack([]);
    setCreases([]);
    setSelectedVertices([]);
    setSelectedFaceId(movedFaces[0]?.id ?? "face-1");
    setMeshCornerEdit(null);
    setSurfaceTool("corner");
    setCurveAmount(0);
    if (targetMode === "advanced") {
      setMeshBuildMode(null);
      setAdvancedTool("select");
      setMeshAngle(0);
      setEditorNotice(`Build moved from ${mode === "free" ? "Free fold" : mode === "guided" ? "Guided build" : "Precision mesh"}. Select a focused region to keep editing.`);
    } else {
      setMeshBuildMode(targetMode);
      if (targetMode === "free") {
        setFreeFolds([]);
        setFreeFoldRedoStack([]);
        setEditingFreeCornerGroupId(null);
        setAngle(54);
        setFreeNotice("Build moved into Free fold. The selected side is focused; applying a fold edits this same object.");
      } else {
        setGuidedCornerEditing(true);
        setGuidedCornerFolds([]);
        setGuidedCornerAngle(54);
        setGuidedNotice("Build moved into Guided build. Use the focused corner lesson to keep editing this object.");
      }
    }
    setMode(targetMode);
    setPendingMode(null);
  };

  const createNewBuildInMode = (targetMode: StudioMode) => {
    resetWorkspace(targetMode);
    setMode(targetMode);
    setPendingMode(null);
    setPaperSizeDraft(paperSize);
    setPaperSizeDialogOpen(true);
  };

  const applyPaperSize = () => {
    const nextSize = {
      width: Math.round(Math.min(100, Math.max(5, paperSizeDraft.width)) * 10) / 10,
      height: Math.round(Math.min(100, Math.max(5, paperSizeDraft.height)) * 10) / 10,
    };
    setPaperSize(nextSize);
    setPaperSizeDraft(nextSize);
    setPaperSizeConfirmed(true);
    setPaperSizeDialogOpen(false);
  };

  const downloadFold = () => {
    const project = {
      app: "Origamoo",
      version: 7,
      mode,
      paper: { color, texture, size: paperSize },
      freeFold: {
        operations: freeFolds,
        preview: { placement: freePlacement, crease: freeCrease, cornerEdgeRatio, side: freeFoldSide, symmetry: symmetryCount, angle, direction },
      },
      guidedFold: {
        shape,
        step: guideStep + 1,
        cornerEditing: guidedCornerEditing,
        cornerOperations: guidedCornerFolds,
        cornerPreview: {
          placement: guidedCornerPlacement,
          ratio: guidedCornerRatio,
          side: guidedFoldSide,
          angle: guidedCornerAngle,
          direction: guidedDirection,
        },
      },
      precisionMesh: {
        faces,
        creases,
        selectedTool: advancedTool,
        aids: {
          symmetry: symmetryCount,
          snapMode,
          snapStep,
          measurementStart,
          measurementEnd,
          cornerCut: { placement: precisionCornerPlacement, edgeRatio: cornerEdgeRatio },
        },
      },
      transfer: { meshBuildMode, liveCornerEdit: meshCornerEdit },
      shaping: { surfaceTool, curveAxis, curveAmount, curveFocus, curveSpread, selectedVertices },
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

  const renderToolRail = () => {
    if (mode === "advanced") {
      const tools: { tool: AdvancedTool; label: string; icon: React.ReactNode }[] = [
        { tool: "select", label: "Face", icon: <MousePointer2 size={18} /> },
        { tool: "subdivide", label: "Split", icon: <Network size={18} /> },
        { tool: "crease", label: "Crease", icon: <PencilRuler size={18} /> },
        { tool: "corner", label: "Corner", icon: <RotateCw size={18} /> },
        { tool: "curve", label: "Curve", icon: <FlipHorizontal2 size={18} /> },
        { tool: "vertex", label: "Vertex", icon: <Move3D size={18} /> },
        { tool: "measure", label: "Measure", icon: <Ruler size={18} /> },
        { tool: "delete", label: "Cut", icon: <Trash2 size={18} /> },
      ];
      return (
        <>
          {tools.map((item) => (
            <button
              className={`tool-button ${advancedTool === item.tool ? "is-active" : ""}`}
              key={item.tool}
              type="button"
              title={toolHelp[item.tool]}
              onClick={() => item.tool === "curve" || item.tool === "vertex"
                ? enableSurfaceEditing(item.tool)
                : setTool(item.tool)}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
          <div className="tool-divider" />
          <button className="tool-button" type="button" title="Undo mesh edit" disabled={!undoStack.length} onClick={undoMesh}>
            <Undo2 size={18} />
            Undo
          </button>
          <button className="tool-button" type="button" title="Redo mesh edit" disabled={!redoStack.length} onClick={redoMesh}>
            <Redo2 size={18} />
            Redo
          </button>
        </>
      );
    }

    const meshShaping = meshBuildMode === mode && (surfaceTool === "curve" || surfaceTool === "vertex");
    return (
      <>
        <button
          className={`tool-button ${mode === "free" ? freeDrawing ? "is-active" : "" : guidedCornerEditing ? "is-active" : ""}`}
          type="button"
          title={mode === "free" ? "Draw a free crease anywhere" : "Focus and edit a guided corner"}
          onClick={mode === "free" ? beginCustomFreeCrease : () => {
            setGuidedCornerEditing(true);
            setSurfaceTool("corner");
            setCurveAmount(0);
            setSelectedVertices([]);
            setGuidedNotice("Guided corner editor opened. The red region is the part that will move.");
          }}
        >
          <PencilRuler size={18} />
          {mode === "free" ? "Crease" : "Corner"}
        </button>
        <button
          className="tool-button"
          type="button"
          title="Change fold direction"
          onClick={mode === "free"
            ? () => setDirection((value) => (value === "valley" ? "mountain" : "valley"))
            : () => setGuidedDirection((value) => (value === "valley" ? "mountain" : "valley"))}
        >
          <FlipHorizontal2 size={18} />
          Flip
        </button>
        <button className={`tool-button ${autoRotate ? "is-active" : ""}`} type="button" title="Auto rotate model" onClick={() => setAutoRotate((value) => !value)}>
          <RotateCw size={18} />
          Rotate
        </button>
        <button
          className={`tool-button ${surfaceTool === "curve" && meshBuildMode === mode ? "is-active" : ""}`}
          type="button"
          title="Curve the paper surface"
          onClick={() => enableSurfaceEditing("curve")}
        >
          <FlipHorizontal2 size={18} />
          Curve
        </button>
        <button
          className={`tool-button ${surfaceTool === "vertex" && meshBuildMode === mode ? "is-active" : ""}`}
          type="button"
          title="Select and move one or two vertices"
          onClick={() => enableSurfaceEditing("vertex")}
        >
          <Move3D size={18} />
          Vertex
        </button>
        <div className="tool-divider" />
        <button
          className="tool-button"
          type="button"
          title={meshShaping ? "Undo mesh shaping" : mode === "free" ? "Undo last committed fold" : "Reduce fold angle"}
          disabled={meshShaping ? undoStack.length === 0 : mode === "free" && freeFolds.length === 0}
          onClick={meshShaping ? undoMesh : mode === "free" ? undoFreeFold : () => setGuidedCornerAngle((value) => Math.max(0, value - 15))}
        >
          <Undo2 size={18} />
          Undo
        </button>
        <button
          className="tool-button"
          type="button"
          title={meshShaping ? "Redo mesh shaping" : mode === "free" ? "Redo committed fold" : "Increase fold angle"}
          disabled={meshShaping ? redoStack.length === 0 : mode === "free" && freeFoldRedoStack.length === 0}
          onClick={meshShaping ? redoMesh : mode === "free" ? redoFreeFold : () => setGuidedCornerAngle((value) => Math.min(180, value + 15))}
        >
          <Redo2 size={18} />
          Redo
        </button>
      </>
    );
  };

  const usesMeshCanvas = mode === "advanced" || meshBuildMode === mode;
  const activeMeshTool: AdvancedTool = mode === "advanced" ? advancedTool : surfaceTool;
  const operationPreviewFaces = mode === "free"
    ? surfaceTool === "corner" ? freeMeshPreviewFaces : faces
    : mode === "guided"
      ? surfaceTool === "corner" ? guidedMeshPreviewFaces : faces
      : precisionCornerPreviewFaces;
  const meshCanvasFaces = activeMeshTool === "curve" ? curvedPreviewFaces : operationPreviewFaces;
  const operationFocusedFaceIds = mode === "free"
    ? freeFocusedFaceIds
    : mode === "guided"
      ? guidedFocusedFaceIds
      : advancedFocusedFaceIds;
  const meshFocusedFaceIds = activeMeshTool === "curve"
    ? curveFocusedFaceIds
    : activeMeshTool === "vertex"
      ? selectedVertexFaceIds
      : operationFocusedFaceIds;
  const meshVisibleCreases = activeMeshTool === "curve" || activeMeshTool === "vertex"
    ? []
    : mode === "free"
      ? freePreviewFolds.map(operationGuide)
      : mode === "guided"
        ? guidedPreviewFolds.map(operationGuide)
        : advancedTool === "corner" || advancedTool === "delete"
          ? [...creases, ...precisionCornerGuides]
          : creases;
  const regionFocusLabel = activeMeshTool === "curve" && usesMeshCanvas
    ? `Bend focus X ${curveFocus[0].toFixed(1)} · Z ${curveFocus[1].toFixed(1)}`
    : activeMeshTool === "vertex" && usesMeshCanvas
      ? `${selectedVertices.length}/2 vertices selected`
      : mode === "free"
        ? `Focused region · side ${freeFoldSide}`
        : mode === "guided"
          ? guidedCornerEditing || meshBuildMode === "guided"
            ? `Focused corner · side ${guidedFoldSide}`
            : `Focused lesson region · step ${guideStep + 1}`
          : advancedTool === "crease"
            ? `Focused crease region · side ${foldSide}`
            : advancedTool === "corner" || advancedTool === "delete"
              ? "Focused corner region"
              : "Focused connected region";

  return (
    <main className="studio-page">
      <SiteHeader studio />
      <div className="studio-layout">
        <aside className="tool-rail" aria-label="Studio tools">
          {renderToolRail()}
          <div className="tool-rail-spacer" />
          <button className={`tool-button ${showGrid ? "is-active" : ""}`} type="button" title="Toggle grid" onClick={() => setShowGrid((value) => !value)}>
            <Grid3X3 size={18} />
            Grid
          </button>
        </aside>

        <section className="studio-stage" aria-label="Interactive 3D folding canvas">
          <div className="mode-switch" aria-label="Folding mode">
            <button className={mode === "free" ? "is-active" : ""} type="button" onClick={() => mode !== "free" && setPendingMode("free")}>Free fold</button>
            <button className={mode === "advanced" ? "is-active" : ""} type="button" onClick={() => mode !== "advanced" && setPendingMode("advanced")}>Precision mesh</button>
            <button className={mode === "guided" ? "is-active" : ""} type="button" onClick={() => mode !== "guided" && setPendingMode("guided")}>Guided build</button>
          </div>

          <div className="region-focus-badge" aria-live="polite">
            <i aria-hidden="true" />
            <span>{regionFocusLabel}</span>
          </div>

          {usesMeshCanvas ? (
            <AdvancedPaperScene
              faces={meshCanvasFaces}
              color={color}
              selectedFaceId={mode === "advanced" ? selectedFaceId : null}
              symmetryFaceIds={mode === "advanced" ? selectedSymmetryFaceIds : []}
              focusedFaceIds={meshFocusedFaceIds}
              selectedVertices={selectedVertices}
              curveFocus={curveFocus}
              paperScale={paperScale}
              activeTool={activeMeshTool}
              previewAngle={mode === "advanced" && advancedTool === "select" ? meshAngle : 0}
              hingeEdge={hingeEdge}
              foldDirection={mode === "guided" ? guidedDirection : direction}
              creases={meshVisibleCreases}
              creaseDraftStart={mode === "advanced" ? creaseDraftStart : null}
              measurementStart={mode === "advanced" ? measurementStart : null}
              measurementEnd={mode === "advanced" ? measurementEnd : null}
              showGrid={showGrid}
              onFaceClick={mode === "advanced"
                ? handleAdvancedFaceClick
                : (_faceId, point) => {
                    if (activeMeshTool === "curve") placeCurveFocus(point, "Clicked paper point");
                    else if (mode === "free" && freeDrawing) handleFreePaperClick([point[0], point[2]]);
                  }}
              onVertexClick={toggleVertexSelection}
            />
          ) : (
            <OrigamiScene
              shape={mode === "free" || guidedCornerEditing ? "paper" : shape}
              color={color}
              progress={mode === "guided" && shape === "crane" ? guideStep / (craneSteps.length - 1) : 1}
              freeFolds={mode === "free" ? freeFolds : guidedCornerFolds}
              freePreviewFolds={mode === "free" ? freePreviewFolds : guidedPreviewFolds}
              freeCreaseDraftStart={mode === "free" ? freeCreaseDraftStart : null}
              freeDrawing={mode === "free" && freeDrawing}
              onFreePaperClick={handleFreePaperClick}
              paperScale={paperScale}
              showGrid={showGrid}
              autoRotate={autoRotate}
              controls
            />
          )}

          <div className={`stage-caption ${mode === "advanced" ? "stage-caption--advanced" : ""}`}>
            <strong>
              {mode === "free"
                ? `${freeFolds.length} ${freeFolds.length === 1 ? "fold" : "folds"} · ${paperSize.width}×${paperSize.height} cm`
                : mode === "guided"
                  ? `${shape} · ${paperSize.width}×${paperSize.height} cm · ${guideStep + 1}/${craneSteps.length}`
                  : `${faces.length} faces · ${vertexCount} vertices · ${paperSize.width}×${paperSize.height} cm`}
            </strong>
            {mode === "free"
              ? freeNotice
              : mode === "guided"
                ? guidedCornerEditing || meshBuildMode === "guided"
                  ? guidedNotice
                  : shape === "crane"
                  ? selectedStep.short
                  : "Drag to inspect the finished model, then change its paper in the panel."
                : editorNotice}
          </div>
        </section>

        <aside className="property-panel" aria-label="Paper and fold properties">
          <div className="panel-heading">
            <span>
              {mode === "free" ? "Independent workspace" : mode === "guided" ? "Shape study" : "Topology workspace"}
            </span>
            <h1>{mode === "free" ? "Fold properties" : mode === "guided" ? "Guided model" : "Precision editor"}</h1>
          </div>

          {mode === "advanced" && (
            <>
              <section className="panel-section mesh-summary" aria-label="Mesh statistics">
                <div><strong>{faces.length}</strong><span>Faces</span></div>
                <div><strong>{vertexCount}</strong><span>Vertices</span></div>
                <div><strong>{creases.length}</strong><span>Creases</span></div>
              </section>
              <section className="panel-section">
                <div className="panel-label"><span>Editing tool</span></div>
                <div className="advanced-tool-options">
                  <button className={advancedTool === "select" ? "is-active" : ""} type="button" onClick={() => setTool("select")}><MousePointer2 size={14} /> Face</button>
                  <button className={advancedTool === "subdivide" ? "is-active" : ""} type="button" onClick={() => setTool("subdivide")}><Network size={14} /> Split</button>
                  <button className={advancedTool === "crease" ? "is-active" : ""} type="button" onClick={() => setTool("crease")}><PencilRuler size={14} /> Crease</button>
                  <button className={advancedTool === "corner" ? "is-active" : ""} type="button" onClick={() => setTool("corner")}><RotateCw size={14} /> Corner</button>
                  <button className={advancedTool === "curve" ? "is-active" : ""} type="button" onClick={() => enableSurfaceEditing("curve")}><FlipHorizontal2 size={14} /> Curve</button>
                  <button className={advancedTool === "vertex" ? "is-active" : ""} type="button" onClick={() => enableSurfaceEditing("vertex")}><Move3D size={14} /> Vertex</button>
                  <button className={advancedTool === "measure" ? "is-active" : ""} type="button" onClick={() => setTool("measure")}><Ruler size={14} /> Measure</button>
                  <button className={advancedTool === "delete" ? "is-active danger-tool" : "danger-tool"} type="button" onClick={() => setTool("delete")}><Trash2 size={14} /> Cut</button>
                </div>
                <p className="editor-help">{toolHelp[advancedTool]}</p>
              </section>
              <section className="panel-section">
                <div className="panel-label"><span>Operation symmetry</span><strong>{symmetryCount}×</strong></div>
                <div className="symmetry-options">
                  {([1, 2, 4, 8] as FreeSymmetryCount[]).map((count) => (
                    <button
                      className={symmetryCount === count ? "is-active" : ""}
                      key={count}
                      type="button"
                      onClick={() => {
                        setSymmetryCount(count);
                        if (advancedTool === "corner" && meshCornerEdit?.mode === "advanced") {
                          rebuildMeshCorner(meshCornerEdit, { symmetryCount: count });
                        }
                      }}
                    >
                      {count === 1 ? "Single" : `${count}-way`}
                    </button>
                  ))}
                </div>
                <p className="editor-help free-fold-help">Repeats Split, Cut, and Fold operations around the sheet center using the same ratio.</p>
              </section>
              <section className="panel-section">
                <div className="panel-label"><span>Snapping</span><strong>{snapMode}</strong></div>
                <div className="snap-options">
                  {(["off", "grid", "vertex", "edge"] as MeshSnapMode[]).map((modeOption) => (
                    <button className={snapMode === modeOption ? "is-active" : ""} key={modeOption} type="button" onClick={() => setSnapMode(modeOption)}>{modeOption}</button>
                  ))}
                </div>
                <div className="snap-step-options" aria-label="Snap spacing">
                  {[0.1, 0.25, 0.5, 1].map((step) => (
                    <button className={snapStep === step ? "is-active" : ""} key={step} type="button" onClick={() => setSnapStep(step)}>{step}</button>
                  ))}
                </div>
                <p className="editor-help free-fold-help">Spacing is measured in paper units. Vertex and edge snaps engage within the selected tolerance.</p>
              </section>

              {advancedTool === "select" && (
                <>
                  <section className="panel-section">
                    <div className="panel-label"><span>Selected face</span><strong>{selectedFace?.id ?? "None"}</strong></div>
                    <div className="hinge-options" aria-label="Choose hinge edge">
                      <button className={hingeEdge === 0 ? "is-active edge-a" : "edge-a"} type="button" onClick={() => setHingeEdge(0)}>A</button>
                      <button className={hingeEdge === 1 ? "is-active edge-b" : "edge-b"} type="button" onClick={() => setHingeEdge(1)}>B</button>
                      <button className={hingeEdge === 2 ? "is-active edge-c" : "edge-c"} type="button" onClick={() => setHingeEdge(2)}>C</button>
                    </div>
                  </section>
                  <FoldAngleControl angle={meshAngle} setAngle={setMeshAngle} />
                  <FoldDirection direction={direction} setDirection={setDirection} />
                  <section className="panel-section compact-action">
                    <button className="button-primary" type="button" onClick={applyFaceFold}>Apply {symmetryCount}× connected fold</button>
                    <button className="danger-action" type="button" onClick={deleteSelectedFace}><Trash2 size={14} /> Symmetry cut selected</button>
                  </section>
                </>
              )}

              {advancedTool === "subdivide" && (
                <section className="panel-section">
                  <div className="panel-label"><span>Subdivision</span><strong>Local</strong></div>
                  <div className="mesh-actions">
                    <button type="button" onClick={subdivideSelectedCenter}>Split selected center</button>
                    <button type="button" onClick={subdivideAll}>Subdivide entire sheet</button>
                  </div>
                  <p className="editor-help">Click inside a face or directly on a snapped edge. Shared-edge splits update both neighboring faces.</p>
                </section>
              )}

              {advancedTool === "crease" && (
                <>
                  <section className="panel-section">
                    <div className="panel-label"><span>Custom crease</span><strong>{creaseDraftStart ? "Choose end" : latestCrease ? "Ready" : "Not drawn"}</strong></div>
                    <div className="fold-direction">
                      <button className={foldSide === "A" ? "is-active" : ""} type="button" onClick={() => setFoldSide("A")}>Fold side A</button>
                      <button className={foldSide === "B" ? "is-active" : ""} type="button" onClick={() => setFoldSide("B")}>Fold side B</button>
                    </div>
                    {latestCrease && (
                      <button className="text-action" type="button" onClick={() => setCreases((items) => items.slice(0, -1))}>Remove latest crease</button>
                    )}
                  </section>
                  <FoldAngleControl angle={meshAngle} setAngle={setMeshAngle} />
                  <FoldDirection direction={direction} setDirection={setDirection} />
                  <section className="panel-section compact-action">
                    <button className="button-primary" type="button" onClick={applyCreaseFold}>Fold across crease</button>
                  </section>
                </>
              )}

              {advancedTool === "corner" && (
                <>
                  <section className="panel-section corner-fold-panel">
                    <div className="corner-cut-heading">
                      <RotateCw size={20} />
                      <div>
                        <div className="panel-label"><span>Movable corner fold</span><strong>{meshCornerEdit?.mode === "advanced" ? "Editing live" : "Preview"}</strong></div>
                        <p className="editor-help">The red paper is the exact region that will move. The crease handles stay editable after applying.</p>
                      </div>
                    </div>
                    <div className="corner-placement-options" aria-label="Corner to fold">
                      {cornerFoldPlacements.map((placement) => (
                        <button
                          className={precisionCornerPlacement === placement ? "is-active" : ""}
                          key={placement}
                          type="button"
                          onClick={() => {
                            setPrecisionCornerPlacement(placement);
                            if (meshCornerEdit?.mode === "advanced") rebuildMeshCorner(meshCornerEdit, { placement });
                            setEditorNotice(`${FREE_FOLD_PRESETS[placement].label} is focused. Move the edge or angle to reshape it.`);
                          }}
                        >
                          {FREE_FOLD_PRESETS[placement].shortLabel}
                        </button>
                      ))}
                    </div>
                    <CornerEdgeControl ratio={cornerEdgeRatio} crease={precisionCornerCrease} onChange={moveCornerEdge} />
                  </section>
                  <FoldAngleControl angle={meshAngle} setAngle={setPrecisionCornerAngle} />
                  <FoldDirection direction={direction} setDirection={setPrecisionCornerDirection} />
                  <section className="panel-section compact-action">
                    <button className="button-primary" type="button" onClick={applyPrecisionCornerFold}>
                      {meshCornerEdit?.mode === "advanced" ? "Update focused corner fold" : "Apply focused corner fold"}
                    </button>
                    <p className="editor-help">After applying, the slider, direction, and angle continue editing this same corner.</p>
                  </section>
                </>
              )}

              {advancedTool === "measure" && (
                <section className="panel-section measurement-panel">
                  <div className="panel-label"><span>Ruler &amp; angle</span><strong>{measurementStats ? "Measured" : measurementStart ? "Choose end" : "Ready"}</strong></div>
                  {measurementStats ? (
                    <div className="measurement-readout">
                      <div><span>Distance</span><strong>{measurementStats.length.toFixed(3)}</strong><small>units</small></div>
                      <div><span>Paper angle</span><strong>{measurementStats.planarAngle.toFixed(1)}°</strong><small>0–180°</small></div>
                      <div><span>Rise angle</span><strong>{measurementStats.riseAngle.toFixed(1)}°</strong><small>3D slope</small></div>
                    </div>
                  ) : (
                    <p className="editor-help">Click two points on the mesh. The current {snapMode} snap mode is applied to both ruler endpoints.</p>
                  )}
                  {(measurementStart || measurementEnd) && (
                    <button className="text-action" type="button" onClick={() => { setMeasurementStart(null); setMeasurementEnd(null); }}>Clear measurement</button>
                  )}
                </section>
              )}

              {advancedTool === "delete" && (
                <section className="panel-section corner-cut-panel">
                  <div className="corner-cut-heading">
                    <Trash2 size={20} />
                    <div>
                      <div className="panel-label"><span>Movable corner cut</span><strong>{symmetryCount}×</strong></div>
                      <p className="editor-help">Choose a corner, then move the preview edge before applying the cut.</p>
                    </div>
                  </div>
                  <div className="corner-placement-options" aria-label="Corner to cut">
                    {cornerFoldPlacements.map((placement) => (
                      <button
                        className={precisionCornerPlacement === placement ? "is-active" : ""}
                        key={placement}
                        type="button"
                        onClick={() => {
                          setPrecisionCornerPlacement(placement);
                          setEditorNotice(`${FREE_FOLD_PRESETS[placement].label} selected. Move the edge, then apply the symmetric cut.`);
                        }}
                      >
                        {FREE_FOLD_PRESETS[placement].shortLabel}
                      </button>
                    ))}
                  </div>
                  <CornerEdgeControl
                    ratio={cornerEdgeRatio}
                    crease={precisionCornerCrease}
                    onChange={moveCornerEdge}
                  />
                  <button className="danger-action corner-cut-apply" type="button" onClick={applySymmetricCornerCut}>
                    <Trash2 size={14} /> Apply {symmetryCount === 1 ? "corner cut" : `${symmetryCount}-way corner cut`}
                  </button>
                  <p className="editor-help">You can still click a mesh face to remove its symmetric matches directly. Undo restores either type of cut.</p>
                </section>
              )}
            </>
          )}

          {mode === "free" && (
            <>
              <section className="panel-section">
                <div className="panel-label"><span>Fold location</span><strong>{freePlacement === "custom" ? "Anywhere" : "Preset"}</strong></div>
                <div className="fold-placement-options">
                  {freeFoldPlacements.map((placement) => (
                    <button
                      className={freePlacement === placement ? "is-active" : ""}
                      key={placement}
                      type="button"
                      onClick={() => chooseFreeFoldPlacement(placement)}
                    >
                      {FREE_FOLD_PRESETS[placement].shortLabel}
                    </button>
                  ))}
                  <button className={freePlacement === "custom" ? "is-active custom-fold-option" : "custom-fold-option"} type="button" onClick={beginCustomFreeCrease}>
                    <PencilRuler size={14} /> {freeDrawing ? "Click the paper…" : "Draw anywhere"}
                  </button>
                </div>
                <p className="editor-help free-fold-help">{freeDrawing ? "Orbiting is paused while you place two crease points." : "Corner presets fold the small flap. Choose side B to fold the rest of the sheet instead."}</p>
              </section>
              {isCornerFoldPlacement(freePlacement) && freeCrease && (
                <section className="panel-section corner-edge-panel">
                  <div className="panel-label">
                    <span>{editingFreeCornerGroupId ? "Committed corner edge" : "Manual corner edge"}</span>
                    <strong>{editingFreeCornerGroupId ? "Editing live" : "Preview"}</strong>
                  </div>
                  <CornerEdgeControl ratio={cornerEdgeRatio} crease={freeCrease} onChange={moveCornerEdge} />
                  <p className="editor-help free-fold-help">
                    {editingFreeCornerGroupId
                      ? "This fold is already part of the model. Moving either handle updates the committed corner immediately."
                      : "The two handles move along the neighboring paper edges. Every symmetry copy uses this exact position."}
                  </p>
                  {editingFreeCornerGroupId && (
                    <button className="text-action" type="button" onClick={() => {
                      setEditingFreeCornerGroupId(null);
                      setFreeNotice("Corner edit finished. Choose another fold or keep working on this build.");
                    }}>
                      Finish corner edit
                    </button>
                  )}
                </section>
              )}
              <section className="panel-section">
                <div className="panel-label"><span>Symmetry repeat</span><strong>{symmetryCount}×</strong></div>
                <div className="symmetry-options">
                  {([1, 2, 4, 8] as FreeSymmetryCount[]).map((count) => (
                    <button className={symmetryCount === count ? "is-active" : ""} key={count} type="button" onClick={() => setSymmetryCount(count)}>
                      {count === 1 ? "Single" : `${count}-way`}
                    </button>
                  ))}
                </div>
                <p className="editor-help free-fold-help">Repeats the same crease, side, angle, and fold ratio evenly around the paper center.</p>
              </section>
              <section className="panel-section">
                <div className="panel-label"><span>Fold region</span><strong>Side {freeFoldSide}</strong></div>
                <div className="fold-direction">
                  <button className={freeFoldSide === "A" ? "is-active" : ""} type="button" onClick={() => setFreeFoldSideLive("A")}>Fold side A</button>
                  <button className={freeFoldSide === "B" ? "is-active" : ""} type="button" onClick={() => setFreeFoldSideLive("B")}>Fold side B</button>
                </div>
              </section>
              <FoldAngleControl angle={angle} setAngle={setAngle} disabled={freeDrawing || !freeCrease} />
              <FoldDirection direction={direction} setDirection={setDirection} />
              <section className="panel-section compact-action free-fold-commit">
                <button
                  className="button-primary"
                  type="button"
                  disabled={freeDrawing || !freeCrease || angle === 0 || freeFolds.length + freePreviewFolds.length > MAX_FREE_FOLDS}
                  onClick={applyFreeFold}
                >
                  Apply {symmetryCount === 1 ? "fold" : `${symmetryCount} symmetric folds`} &amp; add another
                </button>
                <p className="editor-help">Applying keeps this fold in the model. Then choose a new preset or draw the next crease on the folded paper.</p>
              </section>
              <section className="panel-section free-fold-history">
                <div className="panel-label"><span>Fold history</span><strong>{freeFolds.length}/{MAX_FREE_FOLDS}</strong></div>
                {freeFolds.length > 0 ? (
                  <ol>
                    {freeFolds.slice(-4).map((fold, index, visibleFolds) => (
                      <li className={fold.groupId === editingFreeCornerGroupId ? "is-editing" : ""} key={fold.id}>
                        <span>{freeFolds.length - visibleFolds.length + index + 1}</span>
                        <strong>{fold.label}</strong>
                        <small>{fold.angle}° · {fold.direction}</small>
                        {fold.placement && isCornerFoldPlacement(fold.placement) && (
                          <button type="button" onClick={() => editFreeCornerFold(fold)}>Edit corner</button>
                        )}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="editor-help">No folds committed yet. Adjust the preview and apply your first fold.</p>
                )}
                <div className="free-fold-history-actions">
                  <button type="button" disabled={!freeFolds.length} onClick={undoFreeFold}>Undo fold</button>
                  <button type="button" disabled={!freeFoldRedoStack.length} onClick={redoFreeFold}>Redo fold</button>
                </div>
              </section>
            </>
          )}

          {mode === "guided" && (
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
                        if (meshBuildMode !== "guided") setGuidedCornerEditing(false);
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </section>
              <section className="panel-section">
                <div className="panel-label"><span>{shape === "crane" ? "Lesson progress" : "Model view"}</span><strong>{shape === "crane" ? `${guideStep + 1}/${craneSteps.length}` : "Complete"}</strong></div>
                {shape === "crane" ? (
                  <div className="stepper-controls">
                    <button type="button" aria-label="Previous step" disabled={guideStep === 0} onClick={() => setGuideStep((value) => value - 1)}><ChevronLeft size={17} /></button>
                    <div className="stepper-dots">{craneSteps.map((_, index) => <i className={index <= guideStep ? "is-done" : ""} key={index} />)}</div>
                    <button type="button" aria-label="Next step" disabled={guideStep === craneSteps.length - 1} onClick={() => setGuideStep((value) => value + 1)}><ChevronRight size={17} /></button>
                  </div>
                ) : (
                  <p className="editor-help">This finished study is ready to orbit and recolor.</p>
                )}
              </section>
              <section className="panel-section guided-corner-panel">
                <div className="panel-label"><span>Movable folded corner</span><strong>{guidedCornerEditing || meshBuildMode === "guided" ? "Focused" : "Optional"}</strong></div>
                {!guidedCornerEditing && meshBuildMode !== "guided" ? (
                  <>
                    <button className="button-secondary guided-corner-open" type="button" onClick={() => {
                      setGuidedCornerEditing(true);
                      setSurfaceTool("corner");
                      setCurveAmount(0);
                      setSelectedVertices([]);
                      setGuidedNotice("The red region is the paper that will move. Adjust the corner before applying.");
                    }}>
                      Focus &amp; edit a corner
                    </button>
                    <p className="editor-help">Open a guided corner practice without losing the current lesson step.</p>
                  </>
                ) : (
                  <>
                    <div className="corner-placement-options" aria-label="Guided corner to fold">
                      {cornerFoldPlacements.map((placement) => (
                        <button
                          className={guidedCornerPlacement === placement ? "is-active" : ""}
                          key={placement}
                          type="button"
                          onClick={() => {
                            setSurfaceTool("corner");
                            setCurveAmount(0);
                            setSelectedVertices([]);
                            setGuidedCornerPlacement(placement);
                            if (meshCornerEdit?.mode === "guided") rebuildMeshCorner(meshCornerEdit, { placement });
                            setGuidedNotice(`${FREE_FOLD_PRESETS[placement].label} is now focused.`);
                          }}
                        >
                          {FREE_FOLD_PRESETS[placement].shortLabel}
                        </button>
                      ))}
                    </div>
                    <CornerEdgeControl ratio={guidedCornerRatio} crease={guidedCornerCrease} onChange={moveGuidedCorner} />
                    <div className="panel-label guided-side-label"><span>Affected side</span><strong>Side {guidedFoldSide}</strong></div>
                    <div className="fold-direction">
                      <button className={guidedFoldSide === "A" ? "is-active" : ""} type="button" onClick={() => setGuidedSideLive("A")}>Fold side A</button>
                      <button className={guidedFoldSide === "B" ? "is-active" : ""} type="button" onClick={() => setGuidedSideLive("B")}>Fold side B</button>
                    </div>
                  </>
                )}
              </section>
              {(guidedCornerEditing || meshBuildMode === "guided") && (
                <>
                  <FoldAngleControl angle={guidedCornerAngle} setAngle={setGuidedCornerAngleLive} />
                  <FoldDirection direction={guidedDirection} setDirection={setGuidedDirectionLive} />
                  <section className="panel-section compact-action">
                    <button className="button-primary" type="button" onClick={applyGuidedCornerFold}>Apply guided corner fold</button>
                    {meshBuildMode !== "guided" && (
                      <button className="text-action" type="button" onClick={() => setGuidedCornerEditing(false)}>Return to guided model</button>
                    )}
                  </section>
                </>
              )}
            </>
          )}

          {mode !== "advanced" && (
            <section className="panel-section surface-shaping-entry">
              <div className="panel-label"><span>Paper shaping</span><strong>All modes</strong></div>
              <div className="surface-shape-options">
                <button
                  className={surfaceTool === "curve" && meshBuildMode === mode ? "is-active" : ""}
                  type="button"
                  onClick={() => enableSurfaceEditing("curve")}
                >
                  <FlipHorizontal2 size={14} /> Curve paper
                </button>
                <button
                  className={surfaceTool === "vertex" && meshBuildMode === mode ? "is-active" : ""}
                  type="button"
                  onClick={() => enableSurfaceEditing("vertex")}
                >
                  <Move3D size={14} /> Move vertices
                </button>
              </div>
              <p className="editor-help">Place a controlled bend anywhere on the sheet, or select up to two vertex handles and move them together.</p>
            </section>
          )}

          {usesMeshCanvas && activeMeshTool === "curve" && (
            <>
              <section className="panel-section curve-panel">
                <div className="panel-label"><span>Bend location</span><strong>Click paper or choose</strong></div>
                <div className="bend-focus-presets" aria-label="Bend focus shortcuts">
                  {curveFocusPresets.map((preset, index) => {
                    const isActive = Math.hypot(
                      preset.point[0] - curveFocus[0],
                      preset.point[1] - curveFocus[1],
                    ) < 0.001;
                    return (
                      <button
                        className={isActive ? "is-active" : ""}
                        key={preset.label}
                        type="button"
                        onClick={() => placeCurveFocus(preset.point, preset.label)}
                      >
                        {index === 0 ? "Center" : ["NW", "NE", "SW", "SE"][index - 1]}
                      </button>
                    );
                  })}
                </div>
                <div className="bend-location-readout">
                  <span>X <strong>{curveFocus[0].toFixed(2)}</strong></span>
                  <span>Z <strong>{curveFocus[1].toFixed(2)}</strong></span>
                </div>
                <div className="panel-label"><span>Curvature axis</span><strong>{curveAxis.toUpperCase()}</strong></div>
                <div className="axis-options curve-axis-options">
                  <button className={curveAxis === "x" ? "is-active" : ""} type="button" onClick={() => setCurveAxis("x")}>Bend across X</button>
                  <button className={curveAxis === "z" ? "is-active" : ""} type="button" onClick={() => setCurveAxis("z")}>Bend across Z</button>
                </div>
                <div className="panel-label curve-depth-label">
                  <span>Affected spread</span>
                  <strong>{Math.round(curveSpread * 100)}%</strong>
                </div>
                <input
                  aria-label="Bend affected spread"
                  className="fold-range curve-range"
                  max="2"
                  min="0.4"
                  step="0.05"
                  style={{ "--progress": `${((curveSpread - 0.4) / 1.6) * 100}%` } as CSSProperties}
                  type="range"
                  value={curveSpread}
                  onChange={(event) => setCurveSpread(Number(event.target.value))}
                />
                <div className="range-ticks"><span>Local</span><span>Regional</span><span>Wide</span></div>
                <div className="panel-label curve-depth-label">
                  <span>Bend depth</span>
                  <strong>{curveAmount > 0 ? "+" : ""}{curveAmount.toFixed(2)}</strong>
                </div>
                <input
                  aria-label="Paper curve depth"
                  className="fold-range curve-range"
                  max="1.25"
                  min="-1.25"
                  step="0.05"
                  style={{ "--progress": `${((curveAmount + 1.25) / 2.5) * 100}%` } as CSSProperties}
                  type="range"
                  value={curveAmount}
                  onChange={(event) => setCurveAmount(Number(event.target.value))}
                />
                <div className="range-ticks"><span>Concave</span><span>Flat</span><span>Convex</span></div>
                <p className="editor-help">Click the paper to move the red focus marker. Only the highlighted region is affected; shared edges remain joined.</p>
              </section>
              <section className="panel-section compact-action">
                <button className="button-primary" type="button" disabled={curveAmount === 0} onClick={applyCurve}>Apply localized bend</button>
              </section>
            </>
          )}

          {usesMeshCanvas && activeMeshTool === "vertex" && (
            <section className="panel-section vertex-selection-panel">
              <div className="panel-label"><span>Vertex selection</span><strong>{selectedVertices.length}/2 selected</strong></div>
              {selectedVertices.length > 0 ? (
                <>
                  <div className="selected-vertex-list">
                    {selectedVertices.map((selectedVertex, index) => (
                      <div className={`selected-vertex-card selected-vertex-card--${index + 1}`} key={`${selectedVertex.join(":")}-${index}`}>
                        <strong>Vertex {index + 1}</strong>
                        <span>X {selectedVertex[0].toFixed(2)}</span>
                        <span>Y {selectedVertex[1].toFixed(2)}</span>
                        <span>Z {selectedVertex[2].toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="vertex-nudges">
                    <button type="button" onClick={() => nudgeVertices([-0.1, 0, 0])}>X−</button>
                    <button type="button" onClick={() => nudgeVertices([0.1, 0, 0])}>X+</button>
                    <button type="button" onClick={() => nudgeVertices([0, -0.1, 0])}>Y−</button>
                    <button type="button" onClick={() => nudgeVertices([0, 0.1, 0])}>Y+</button>
                    <button type="button" onClick={() => nudgeVertices([0, 0, -0.1])}>Z−</button>
                    <button type="button" onClick={() => nudgeVertices([0, 0, 0.1])}>Z+</button>
                  </div>
                  <button className="text-action" type="button" onClick={() => setSelectedVertices([])}>Clear vertex selection</button>
                </>
              ) : (
                <p className="editor-help">Choose one or two white handles on the paper. Selecting a third keeps the two most recent handles.</p>
              )}
            </section>
          )}

          <section className="panel-section paper-size-panel">
            <div className="panel-label"><span>Paper size</span><strong>Centimeters</strong></div>
            <div className="paper-size-summary">
              <span><strong>{paperSize.width}</strong> cm wide</span>
              <i aria-hidden="true">×</i>
              <span><strong>{paperSize.height}</strong> cm high</span>
            </div>
            <button
              className="button-secondary paper-size-change"
              type="button"
              onClick={() => {
                setPaperSizeDraft(paperSize);
                setPaperSizeDialogOpen(true);
              }}
            >
              Change paper size
            </button>
          </section>

          <section className="panel-section">
            <div className="panel-label"><span>Paper color</span><strong>{color.toUpperCase()}</strong></div>
            <div className="color-options">
              {colors.map((item) => (
                <button className={`color-swatch ${color === item ? "is-active" : ""}`} key={item} style={{ "--swatch": item } as CSSProperties} type="button" aria-label={`Use ${item} paper`} onClick={() => setColor(item)} />
              ))}
              <label
                className={`color-wheel ${!colors.includes(color) ? "is-active" : ""}`}
                style={{ "--selected-color": color } as CSSProperties}
                title="Choose any paper color"
              >
                <input
                  id="paper-color-wheel"
                  type="color"
                  value={color}
                  aria-label="Choose any paper color"
                  onChange={(event) => setColor(event.target.value)}
                />
                <span aria-hidden="true" />
              </label>
            </div>
            <label className="color-wheel-label" htmlFor="paper-color-wheel">Any color</label>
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
            <button className="button-primary" type="button" onClick={downloadFold}><Download size={15} /> {saved ? "Fold saved" : "Save fold"}</button>
            <button className="button-secondary" type="button" onClick={reset}>Reset workspace</button>
            <p className={`local-storage-status local-storage-status--${localSaveStatus}`}>
              <i aria-hidden="true" />
              {localSaveStatus === "error"
                ? "Could not save in this browser"
                : localSaveStatus === "loading"
                  ? "Restoring your last edit…"
                  : "Saved locally · safe to refresh"}
            </p>
          </div>
        </aside>
      </div>
      {paperSizeDialogOpen && (
        <div
          className="workspace-dialog-backdrop"
          role="presentation"
          onMouseDown={() => {
            if (paperSizeConfirmed) setPaperSizeDialogOpen(false);
          }}
        >
          <form
            aria-labelledby="paper-size-dialog-title"
            aria-modal="true"
            className="workspace-dialog paper-size-dialog"
            role="dialog"
            onSubmit={(event) => {
              event.preventDefault();
              applyPaperSize();
            }}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <span className="workspace-dialog-kicker">New paper setup</span>
            <h2 id="paper-size-dialog-title">What size paper do you want to use?</h2>
            <p>Choose a common format or enter a custom width and height. The proportions apply to Free Fold, Precision Mesh, and Guided Build.</p>
            <div className="paper-size-presets" aria-label="Common paper sizes">
              {PAPER_SIZE_PRESETS.map((preset) => {
                const isActive =
                  Math.abs(paperSizeDraft.width - preset.size.width) < 0.01 &&
                  Math.abs(paperSizeDraft.height - preset.size.height) < 0.01;
                return (
                  <button
                    className={isActive ? "is-active" : ""}
                    key={preset.label}
                    type="button"
                    onClick={() => setPaperSizeDraft(preset.size)}
                  >
                    <strong>{preset.label}</strong>
                    <small>{preset.size.width} × {preset.size.height} cm</small>
                  </button>
                );
              })}
            </div>
            <div className="paper-size-fields">
              <label>
                <span>Width (cm)</span>
                <input
                  max="100"
                  min="5"
                  required
                  step="0.1"
                  type="number"
                  value={paperSizeDraft.width}
                  onChange={(event) => setPaperSizeDraft((size) => ({ ...size, width: Number(event.target.value) }))}
                />
              </label>
              <button
                aria-label="Swap paper width and height"
                className="paper-size-swap"
                type="button"
                onClick={() => setPaperSizeDraft((size) => ({ width: size.height, height: size.width }))}
              >
                ↔
              </button>
              <label>
                <span>Height (cm)</span>
                <input
                  max="100"
                  min="5"
                  required
                  step="0.1"
                  type="number"
                  value={paperSizeDraft.height}
                  onChange={(event) => setPaperSizeDraft((size) => ({ ...size, height: Number(event.target.value) }))}
                />
              </label>
            </div>
            <div className="paper-size-dialog-actions">
              {paperSizeConfirmed && (
                <button className="workspace-dialog-cancel" type="button" onClick={() => setPaperSizeDialogOpen(false)}>Keep current size</button>
              )}
              <button className="button-primary" type="submit">Use {paperSizeDraft.width || 0} × {paperSizeDraft.height || 0} cm paper</button>
            </div>
          </form>
        </div>
      )}
      {pendingMode && (
        <div className="workspace-dialog-backdrop" role="presentation" onMouseDown={() => setPendingMode(null)}>
          <section
            aria-labelledby="workspace-dialog-title"
            aria-modal="true"
            className="workspace-dialog"
            role="dialog"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <span className="workspace-dialog-kicker">Switch workspace</span>
            <h2 id="workspace-dialog-title">
              Continue in {pendingMode === "free" ? "Free fold" : pendingMode === "advanced" ? "Precision mesh" : "Guided build"}?
            </h2>
            <p>Choose whether this edited object should move with you, or start a clean build in the destination workspace.</p>
            <div className="workspace-dialog-actions">
              <button className="workspace-dialog-move" type="button" onClick={() => moveBuildToMode(pendingMode)}>
                <Move3D size={17} />
                <span><strong>Move this build</strong><small>Keep its current geometry and continue editing.</small></span>
              </button>
              <button type="button" onClick={() => createNewBuildInMode(pendingMode)}>
                <Network size={17} />
                <span><strong>Create a new build</strong><small>Open a fresh object in that workspace.</small></span>
              </button>
            </div>
            <button className="workspace-dialog-cancel" type="button" onClick={() => setPendingMode(null)}>Cancel</button>
          </section>
        </div>
      )}
    </main>
  );
}

function CornerEdgeControl({
  ratio,
  crease,
  onChange,
}: {
  ratio: number;
  crease: FreeCrease;
  onChange: (ratio: number) => void;
}) {
  const percentage = Math.round(ratio * 100);
  const areaPercentage = 50 * ratio * ratio;
  return (
    <div className="corner-edge-control">
      <div className="panel-label"><span>Edge distance</span><strong>{percentage}%</strong></div>
      <input
        className="fold-range corner-edge-range"
        style={{ "--progress": `${((ratio - 0.05) / 0.9) * 100}%` } as CSSProperties}
        type="range"
        min="0.05"
        max="0.95"
        step="0.01"
        value={ratio}
        aria-label="Move corner cut edge"
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <div className="range-ticks"><span>Small corner</span><span>{areaPercentage.toFixed(1)}% area</span><span>Large corner</span></div>
      <div className="corner-edge-coordinates" aria-label="Corner edge endpoint coordinates">
        <span>Start <strong>X {crease[0][0].toFixed(2)} · Z {crease[0][1].toFixed(2)}</strong></span>
        <span>End <strong>X {crease[1][0].toFixed(2)} · Z {crease[1][1].toFixed(2)}</strong></span>
      </div>
      <div className="corner-edge-nudges">
        <button type="button" disabled={ratio <= 0.05} onClick={() => onChange(ratio - 0.01)}>Move in −1%</button>
        <button type="button" disabled={ratio >= 0.95} onClick={() => onChange(ratio + 0.01)}>Move out +1%</button>
      </div>
    </div>
  );
}

function FoldAngleControl({
  angle,
  setAngle,
  disabled = false,
}: {
  angle: number;
  setAngle: (value: number) => void;
  disabled?: boolean;
}) {
  return (
    <section className="panel-section">
      <div className="panel-label"><span>Fold angle</span><strong>{angle}°</strong></div>
      <input
        className="fold-range"
        style={{ "--progress": `${(angle / 180) * 100}%` } as CSSProperties}
        type="range"
        min="0"
        max="180"
        value={angle}
        disabled={disabled}
        aria-label="Fold angle"
        onChange={(event) => setAngle(Number(event.target.value))}
      />
      <div className="range-ticks"><span>Flat</span><span>90°</span><span>Closed</span></div>
    </section>
  );
}

function FoldDirection({
  direction,
  setDirection,
}: {
  direction: "valley" | "mountain";
  setDirection: (value: "valley" | "mountain") => void;
}) {
  return (
    <section className="panel-section">
      <div className="panel-label"><span>Direction</span></div>
      <div className="fold-direction">
        <button className={direction === "valley" ? "is-active" : ""} type="button" onClick={() => setDirection("valley")}>Valley</button>
        <button className={direction === "mountain" ? "is-active" : ""} type="button" onClick={() => setDirection("mountain")}>Mountain</button>
      </div>
    </section>
  );
}
