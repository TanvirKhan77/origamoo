"use client";

import type { CSSProperties } from "react";
import { useMemo, useRef, useState } from "react";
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
  cutFacesAcrossCrease,
  faceCentroid,
  foldConnectedFacesAroundEdge,
  foldFacesAcrossCrease,
  moveSharedVertex,
  snapPointToMesh,
  splitFacesAtPoint,
  subdivideFaceAt,
  symmetricFaceIds,
  symmetricPaperPoints,
  uniqueVertices,
} from "@/lib/paperMesh";

type StudioMode = "free" | "guided" | "advanced";

const colors = ["#f2eee5", "#b21e2b", "#b88624", "#35404a", "#c8765d"];
const MAX_FREE_FOLDS = 32;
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
  vertex: "Select any vertex handle and nudge it along X, Y, or Z for precise shaping and small corrections.",
  measure: "Place two snapped points to measure true 3D distance, paper-plane angle, and vertical rise angle.",
  delete: "Cut a face away. Symmetry mode repeats the same cut evenly around the paper center.",
};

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
  const [angle, setAngle] = useState(54);
  const [direction, setDirection] = useState<"valley" | "mountain">("valley");
  const [color, setColor] = useState(colors[0]);
  const [texture, setTexture] = useState("Premium Washi");
  const [shape, setShape] = useState<Exclude<OrigamiShape, "paper">>("crane");
  const [guideStep, setGuideStep] = useState(0);
  const [showGrid, setShowGrid] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [saved, setSaved] = useState(false);

  const [faces, setFaces] = useState<PaperFace[]>(createInitialPaper);
  const [creases, setCreases] = useState<CreaseGuide[]>([]);
  const [creaseDraftStart, setCreaseDraftStart] = useState<PaperPoint | null>(null);
  const [advancedTool, setAdvancedTool] = useState<AdvancedTool>("subdivide");
  const [selectedFaceId, setSelectedFaceId] = useState<string | null>("face-1");
  const [selectedVertex, setSelectedVertex] = useState<PaperPoint | null>(null);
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

  const selectedStep = craneSteps[guideStep];
  const selectedFace = faces.find((face) => face.id === selectedFaceId) ?? null;
  const latestCrease = creases.at(-1) ?? null;
  const vertexCount = uniqueVertices(faces).length;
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

  const chooseFreeFoldPlacement = (placement: Exclude<FreeFoldPlacement, "custom">) => {
    setFreePlacement(placement);
    setFreeCrease(isCornerFoldPlacement(placement)
      ? createCornerCrease(placement, cornerEdgeRatio)
      : FREE_FOLD_PRESETS[placement].crease);
    setFreeFoldSide("A");
    setFreeCreaseDraftStart(null);
    setFreeDrawing(false);
    setFreeNotice(`${FREE_FOLD_PRESETS[placement].label} selected. Choose the side, direction, and angle.`);
  };

  const moveCornerEdge = (ratio: number) => {
    const nextRatio = clampCornerEdgeRatio(ratio);
    setCornerEdgeRatio(nextRatio);
    if (isCornerFoldPlacement(freePlacement)) {
      setFreeCrease(createCornerCrease(freePlacement, nextRatio));
    }
    if (mode === "free") {
      setFreeNotice(`Corner edge moved to ${Math.round(nextRatio * 100)}% along both neighboring sides. Symmetry copies stay synchronized.`);
    } else if (mode === "advanced") {
      setEditorNotice(`Corner cut guide moved to ${Math.round(nextRatio * 100)}%. Apply the cut when the preview is in the right position.`);
    }
  };

  const beginCustomFreeCrease = () => {
    setMode("free");
    setFreePlacement("custom");
    setFreeCrease(null);
    setFreeFoldSide("A");
    setFreeCreaseDraftStart(null);
    setFreeDrawing(true);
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

    const operations = freePreviewFolds.map((fold) => ({
      ...fold,
      id: `free-fold-${freeFoldId.current++}`,
    }));
    setFreeFolds((folds) => [...folds, ...operations]);
    setFreeFoldRedoStack([]);
    setAngle(0);
    setFreeNotice(`${operations.length}-way fold committed. Choose another location or draw the next crease on the folded paper.`);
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

  const setTool = (tool: AdvancedTool) => {
    setAdvancedTool(tool);
    setMeshAngle(0);
    if (tool !== "crease") setCreaseDraftStart(null);
    if (tool !== "vertex") setSelectedVertex(null);
    setEditorNotice(toolHelp[tool]);
  };

  const commitFaces = (nextFaces: PaperFace[], notice: string) => {
    setUndoStack((stack) => [...stack, cloneFaces(faces)].slice(-40));
    setRedoStack([]);
    setFaces(cloneFaces(nextFaces));
    setEditorNotice(notice);
  };

  const undoMesh = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack.at(-1)!;
    setRedoStack((stack) => [...stack, cloneFaces(faces)].slice(-40));
    setFaces(cloneFaces(previous));
    setUndoStack((stack) => stack.slice(0, -1));
    setSelectedFaceId(null);
    setSelectedVertex(null);
    setMeshAngle(0);
    setMeasurementStart(null);
    setMeasurementEnd(null);
    setEditorNotice("Undid the previous mesh edit.");
  };

  const redoMesh = () => {
    if (redoStack.length === 0) return;
    const next = redoStack.at(-1)!;
    setUndoStack((stack) => [...stack, cloneFaces(faces)].slice(-40));
    setFaces(cloneFaces(next));
    setRedoStack((stack) => stack.slice(0, -1));
    setSelectedFaceId(null);
    setSelectedVertex(null);
    setMeshAngle(0);
    setMeasurementStart(null);
    setMeasurementEnd(null);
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

  const handleAdvancedFaceClick = (clickedFaceId: string, point: PaperPoint) => {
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
      setSelectedVertex(null);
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
      setSelectedVertex([...nearest]);
      setEditorNotice("Nearest vertex selected. Use the axis nudges in the properties panel.");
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
    setSelectedVertex(null);
    setMeshAngle(0);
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
    setSelectedVertex(null);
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

  const nudgeVertex = (delta: PaperPoint) => {
    if (!selectedVertex) return;
    const result = moveSharedVertex(faces, selectedVertex, delta);
    commitFaces(result.faces, `Moved the selected vertex by (${delta.join(", ")}).`);
    setSelectedVertex(result.point);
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

  const reset = () => {
    if (mode === "advanced") {
      setFaces(createInitialPaper());
      setCreases([]);
      setCreaseDraftStart(null);
      setUndoStack([]);
      setRedoStack([]);
      setSelectedFaceId("face-1");
      setSelectedVertex(null);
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
    setAngle(54);
    setDirection("valley");
    setColor(colors[0]);
    setGuideStep(0);
    setAutoRotate(false);
    freeFoldId.current = 1;
  };

  const downloadFold = () => {
    const project = {
      app: "Origamoo",
      version: 6,
      mode,
      paper: { color, texture },
      freeFold: {
        operations: freeFolds,
        preview: { placement: freePlacement, crease: freeCrease, cornerEdgeRatio, side: freeFoldSide, symmetry: symmetryCount, angle, direction },
      },
      guidedFold: { shape, step: guideStep + 1 },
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
              onClick={() => setTool(item.tool)}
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

    return (
      <>
        <button className={`tool-button ${mode === "free" && freeDrawing ? "is-active" : ""}`} type="button" title="Draw a free crease anywhere" onClick={beginCustomFreeCrease}>
          <PencilRuler size={18} />
          Crease
        </button>
        <button className="tool-button" type="button" title="Change fold direction" onClick={() => setDirection((value) => (value === "valley" ? "mountain" : "valley"))}>
          <FlipHorizontal2 size={18} />
          Flip
        </button>
        <button className={`tool-button ${autoRotate ? "is-active" : ""}`} type="button" title="Auto rotate model" onClick={() => setAutoRotate((value) => !value)}>
          <RotateCw size={18} />
          Rotate
        </button>
        <div className="tool-divider" />
        <button
          className="tool-button"
          type="button"
          title={mode === "free" ? "Undo last committed fold" : "Reduce fold angle"}
          disabled={mode === "free" && freeFolds.length === 0}
          onClick={mode === "free" ? undoFreeFold : () => setAngle((value) => Math.max(0, value - 15))}
        >
          <Undo2 size={18} />
          Undo
        </button>
        <button
          className="tool-button"
          type="button"
          title={mode === "free" ? "Redo committed fold" : "Increase fold angle"}
          disabled={mode === "free" && freeFoldRedoStack.length === 0}
          onClick={mode === "free" ? redoFreeFold : () => setAngle((value) => Math.min(180, value + 15))}
        >
          <Redo2 size={18} />
          Redo
        </button>
      </>
    );
  };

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
            <button className={mode === "free" ? "is-active" : ""} type="button" onClick={() => setMode("free")}>Free fold</button>
            <button className={mode === "advanced" ? "is-active" : ""} type="button" onClick={() => setMode("advanced")}>Precision mesh</button>
            <button className={mode === "guided" ? "is-active" : ""} type="button" onClick={() => setMode("guided")}>Guided build</button>
          </div>

          {mode === "advanced" ? (
            <AdvancedPaperScene
              faces={faces}
              color={color}
              selectedFaceId={selectedFaceId}
              symmetryFaceIds={selectedSymmetryFaceIds}
              selectedVertex={selectedVertex}
              activeTool={advancedTool}
              previewAngle={advancedTool === "select" ? meshAngle : 0}
              hingeEdge={hingeEdge}
              foldDirection={direction}
              creases={advancedTool === "delete" ? [...creases, ...precisionCornerGuides] : creases}
              creaseDraftStart={creaseDraftStart}
              measurementStart={measurementStart}
              measurementEnd={measurementEnd}
              showGrid={showGrid}
              onFaceClick={handleAdvancedFaceClick}
              onVertexClick={(point) => {
                setSelectedVertex(point);
                setEditorNotice("Vertex selected. Nudge it along any axis from the panel.");
              }}
            />
          ) : (
            <OrigamiScene
              shape={mode === "free" ? "paper" : shape}
              color={color}
              progress={mode === "guided" && shape === "crane" ? guideStep / (craneSteps.length - 1) : 1}
              freeFolds={freeFolds}
              freePreviewFolds={freePreviewFolds}
              freeCreaseDraftStart={freeCreaseDraftStart}
              freeDrawing={mode === "free" && freeDrawing}
              onFreePaperClick={handleFreePaperClick}
              showGrid={showGrid}
              autoRotate={autoRotate}
              controls
            />
          )}

          <div className={`stage-caption ${mode === "advanced" ? "stage-caption--advanced" : ""}`}>
            <strong>
              {mode === "free"
                ? `${freeFolds.length} ${freeFolds.length === 1 ? "fold" : "folds"} · ${freeFoldLabel} · side ${freeFoldSide}`
                : mode === "guided"
                  ? `${shape} · ${guideStep + 1}/${craneSteps.length}`
                  : `${faces.length} faces · ${vertexCount} vertices · ${creases.length} creases`}
            </strong>
            {mode === "free"
              ? freeNotice
              : mode === "guided"
                ? shape === "crane"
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
                  <button className={advancedTool === "vertex" ? "is-active" : ""} type="button" onClick={() => setTool("vertex")}><Move3D size={14} /> Vertex</button>
                  <button className={advancedTool === "measure" ? "is-active" : ""} type="button" onClick={() => setTool("measure")}><Ruler size={14} /> Measure</button>
                  <button className={advancedTool === "delete" ? "is-active danger-tool" : "danger-tool"} type="button" onClick={() => setTool("delete")}><Trash2 size={14} /> Cut</button>
                </div>
                <p className="editor-help">{toolHelp[advancedTool]}</p>
              </section>
              <section className="panel-section">
                <div className="panel-label"><span>Operation symmetry</span><strong>{symmetryCount}×</strong></div>
                <div className="symmetry-options">
                  {([1, 2, 4, 8] as FreeSymmetryCount[]).map((count) => (
                    <button className={symmetryCount === count ? "is-active" : ""} key={count} type="button" onClick={() => setSymmetryCount(count)}>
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

              {advancedTool === "vertex" && (
                <section className="panel-section">
                  <div className="panel-label"><span>Vertex coordinates</span><strong>{selectedVertex ? "Selected" : "None"}</strong></div>
                  {selectedVertex ? (
                    <>
                      <div className="coordinate-readout">
                        <span>X <strong>{selectedVertex[0].toFixed(2)}</strong></span>
                        <span>Y <strong>{selectedVertex[1].toFixed(2)}</strong></span>
                        <span>Z <strong>{selectedVertex[2].toFixed(2)}</strong></span>
                      </div>
                      <div className="vertex-nudges">
                        <button type="button" onClick={() => nudgeVertex([-0.1, 0, 0])}>X−</button>
                        <button type="button" onClick={() => nudgeVertex([0.1, 0, 0])}>X+</button>
                        <button type="button" onClick={() => nudgeVertex([0, -0.1, 0])}>Y−</button>
                        <button type="button" onClick={() => nudgeVertex([0, 0.1, 0])}>Y+</button>
                        <button type="button" onClick={() => nudgeVertex([0, 0, -0.1])}>Z−</button>
                        <button type="button" onClick={() => nudgeVertex([0, 0, 0.1])}>Z+</button>
                      </div>
                    </>
                  ) : (
                    <p className="editor-help">Choose a white vertex handle on the paper to reveal precise movement controls.</p>
                  )}
                </section>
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
                  <div className="panel-label"><span>Manual corner edge</span><strong>Live</strong></div>
                  <CornerEdgeControl ratio={cornerEdgeRatio} crease={freeCrease} onChange={moveCornerEdge} />
                  <p className="editor-help free-fold-help">The two handles move along the neighboring paper edges. Every symmetry copy uses this exact position.</p>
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
                  <button className={freeFoldSide === "A" ? "is-active" : ""} type="button" onClick={() => setFreeFoldSide("A")}>Fold side A</button>
                  <button className={freeFoldSide === "B" ? "is-active" : ""} type="button" onClick={() => setFreeFoldSide("B")}>Fold side B</button>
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
                      <li key={fold.id}>
                        <span>{freeFolds.length - visibleFolds.length + index + 1}</span>
                        <strong>{fold.label}</strong>
                        <small>{fold.angle}° · {fold.direction}</small>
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
                    <button className={shape === item.value ? "is-active" : ""} key={item.value} type="button" onClick={() => { setShape(item.value); setGuideStep(item.value === "crane" ? 0 : craneSteps.length - 1); }}>{item.label}</button>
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
            </>
          )}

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
          </div>
        </aside>
      </div>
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
