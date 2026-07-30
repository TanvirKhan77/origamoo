export type FreeCreasePoint = [number, number];
export type FreeCrease = [FreeCreasePoint, FreeCreasePoint];
export type FreeFoldSide = "A" | "B";
export type FreeFoldDirection = "valley" | "mountain";
export type FreeSymmetryCount = 1 | 2 | 4 | 8;
export type FreeFoldPoint3D = [number, number, number];
export type FreeFoldOperation = {
  id: string;
  crease: FreeCrease;
  side: FreeFoldSide;
  angle: number;
  direction: FreeFoldDirection;
  label: string;
  groupId?: string;
  placement?: FreeFoldPlacement;
  cornerEdgeRatio?: number;
  symmetryCount?: FreeSymmetryCount;
};
export type FreeFoldRenderedPiece = {
  materialPoints: FreeCreasePoint[];
  points: FreeFoldPoint3D[];
  previewMoving: boolean;
};
export type FreeFoldPlacement =
  | "center-vertical"
  | "center-horizontal"
  | "diagonal"
  | "corner-nw"
  | "corner-ne"
  | "corner-sw"
  | "corner-se"
  | "custom";

export type CornerFoldPlacement = Extract<FreeFoldPlacement, `corner-${string}`>;

export function isCornerFoldPlacement(
  placement: FreeFoldPlacement,
): placement is CornerFoldPlacement {
  return placement.startsWith("corner-");
}

export function createCornerCrease(
  placement: CornerFoldPlacement,
  ratio: number,
): FreeCrease {
  const clampedRatio = Math.min(0.95, Math.max(0.05, ratio));
  const offset = clampedRatio * 4;

  switch (placement) {
    case "corner-nw":
      return [[-2 + offset, -2], [-2, -2 + offset]];
    case "corner-ne":
      return [[2, -2 + offset], [2 - offset, -2]];
    case "corner-sw":
      return [[-2, 2 - offset], [-2 + offset, 2]];
    case "corner-se":
      return [[2 - offset, 2], [2, 2 - offset]];
  }
}

type PresetPlacement = Exclude<FreeFoldPlacement, "custom">;

export const FREE_FOLD_PRESETS: Record<
  PresetPlacement,
  { label: string; shortLabel: string; crease: FreeCrease }
> = {
  "center-vertical": {
    label: "Vertical middle",
    shortLabel: "Middle ↕",
    crease: [[0, -2], [0, 2]],
  },
  "center-horizontal": {
    label: "Horizontal middle",
    shortLabel: "Middle ↔",
    crease: [[-2, 0], [2, 0]],
  },
  diagonal: {
    label: "Full diagonal",
    shortLabel: "Diagonal",
    crease: [[-2, -2], [2, 2]],
  },
  "corner-nw": {
    label: "Top-left corner",
    shortLabel: "Corner ↖",
    crease: [[0, -2], [-2, 0]],
  },
  "corner-ne": {
    label: "Top-right corner",
    shortLabel: "Corner ↗",
    crease: [[2, 0], [0, -2]],
  },
  "corner-sw": {
    label: "Bottom-left corner",
    shortLabel: "Corner ↙",
    crease: [[-2, 0], [0, 2]],
  },
  "corner-se": {
    label: "Bottom-right corner",
    shortLabel: "Corner ↘",
    crease: [[0, 2], [2, 0]],
  },
};

function rotateMaterialPoint(point: FreeCreasePoint, radians: number): FreeCreasePoint {
  const cosine = Math.cos(radians);
  const sine = Math.sin(radians);
  const x = point[0] * cosine - point[1] * sine;
  const z = point[0] * sine + point[1] * cosine;
  return [Math.abs(x) < 0.0000001 ? 0 : x, Math.abs(z) < 0.0000001 ? 0 : z];
}

export function createSymmetricFoldOperations(
  baseOperation: FreeFoldOperation,
  count: FreeSymmetryCount,
) {
  return Array.from({ length: count }, (_, index): FreeFoldOperation => {
    const radians = index * Math.PI * 2 / count;
    return {
      ...baseOperation,
      id: count === 1 ? baseOperation.id : `${baseOperation.id}-symmetry-${index + 1}`,
      crease: [
        rotateMaterialPoint(baseOperation.crease[0], radians),
        rotateMaterialPoint(baseOperation.crease[1], radians),
      ],
      label: count === 1 ? baseOperation.label : `${baseOperation.label} · ${count}-way ${index + 1}`,
    };
  });
}

const PAPER_MIN = -2;
const PAPER_MAX = 2;
const EPSILON = 0.000001;
const PAPER_SQUARE: FreeCreasePoint[] = [
  [PAPER_MIN, PAPER_MIN],
  [PAPER_MAX, PAPER_MIN],
  [PAPER_MAX, PAPER_MAX],
  [PAPER_MIN, PAPER_MAX],
];

function signedDistance(point: FreeCreasePoint, crease: FreeCrease) {
  const [[startX, startZ], [endX, endZ]] = crease;
  return (endX - startX) * (point[1] - startZ) - (endZ - startZ) * (point[0] - startX);
}

function lineIntersection(
  start: FreeCreasePoint,
  end: FreeCreasePoint,
  startDistance: number,
  endDistance: number,
): FreeCreasePoint {
  const ratio = startDistance / (startDistance - endDistance);
  return [
    start[0] + (end[0] - start[0]) * ratio,
    start[1] + (end[1] - start[1]) * ratio,
  ];
}

function clipPolygon(points: FreeCreasePoint[], crease: FreeCrease, keepPositive: boolean) {
  const clipped: FreeCreasePoint[] = [];

  points.forEach((point, index) => {
    const previous = points[(index + points.length - 1) % points.length];
    const pointDistance = signedDistance(point, crease);
    const previousDistance = signedDistance(previous, crease);
    const pointInside = keepPositive ? pointDistance >= -EPSILON : pointDistance <= EPSILON;
    const previousInside = keepPositive ? previousDistance >= -EPSILON : previousDistance <= EPSILON;

    if (pointInside !== previousInside) {
      clipped.push(lineIntersection(previous, point, previousDistance, pointDistance));
    }
    if (pointInside) clipped.push([...point]);
  });

  const deduplicated = clipped.filter((point, index) => {
    if (index === 0) return true;
    const previous = clipped[index - 1];
    return Math.hypot(point[0] - previous[0], point[1] - previous[1]) > EPSILON;
  });
  if (
    deduplicated.length > 1 &&
    Math.hypot(
      deduplicated[0][0] - deduplicated.at(-1)![0],
      deduplicated[0][1] - deduplicated.at(-1)![1],
    ) <= EPSILON
  ) {
    deduplicated.pop();
  }

  return deduplicated;
}

export function creaseSegmentInsidePaper(crease: FreeCrease): FreeCrease | null {
  const [[startX, startZ], [endX, endZ]] = crease;
  const deltaX = endX - startX;
  const deltaZ = endZ - startZ;
  const candidates: { point: FreeCreasePoint; ratio: number }[] = [];

  const addCandidate = (point: FreeCreasePoint, ratio: number) => {
    if (
      point[0] < PAPER_MIN - EPSILON ||
      point[0] > PAPER_MAX + EPSILON ||
      point[1] < PAPER_MIN - EPSILON ||
      point[1] > PAPER_MAX + EPSILON
    ) {
      return;
    }
    if (candidates.some((candidate) => Math.hypot(candidate.point[0] - point[0], candidate.point[1] - point[1]) < EPSILON)) {
      return;
    }
    candidates.push({ point, ratio });
  };

  if (Math.abs(deltaX) > EPSILON) {
    [PAPER_MIN, PAPER_MAX].forEach((x) => {
      const ratio = (x - startX) / deltaX;
      addCandidate([x, startZ + deltaZ * ratio], ratio);
    });
  }
  if (Math.abs(deltaZ) > EPSILON) {
    [PAPER_MIN, PAPER_MAX].forEach((z) => {
      const ratio = (z - startZ) / deltaZ;
      addCandidate([startX + deltaX * ratio, z], ratio);
    });
  }

  if (candidates.length < 2) return null;
  candidates.sort((a, b) => a.ratio - b.ratio);
  return [candidates[0].point, candidates.at(-1)!.point];
}

export function splitPaperByCrease(crease: FreeCrease, foldSide: FreeFoldSide) {
  const length = Math.hypot(crease[1][0] - crease[0][0], crease[1][1] - crease[0][1]);
  if (length < 0.05) return null;

  const positive = clipPolygon(PAPER_SQUARE, crease, true);
  const negative = clipPolygon(PAPER_SQUARE, crease, false);
  const creaseSegment = creaseSegmentInsidePaper(crease);
  if (!creaseSegment || positive.length < 3 || negative.length < 3) return null;

  return {
    moving: foldSide === "A" ? positive : negative,
    stationary: foldSide === "A" ? negative : positive,
    creaseSegment,
  };
}

function polygonArea(points: FreeCreasePoint[]) {
  return Math.abs(points.reduce((sum, point, index) => {
    const next = points[(index + 1) % points.length];
    return sum + point[0] * next[1] - next[0] * point[1];
  }, 0)) * 0.5;
}

function splitMaterialPieces(operations: FreeFoldOperation[]) {
  return operations.reduce<FreeCreasePoint[][]>((pieces, operation) => {
    return pieces.flatMap((piece) => {
      const positive = clipPolygon(piece, operation.crease, true);
      const negative = clipPolygon(piece, operation.crease, false);
      const validPositive = positive.length >= 3 && polygonArea(positive) > EPSILON;
      const validNegative = negative.length >= 3 && polygonArea(negative) > EPSILON;
      return validPositive && validNegative ? [positive, negative] : [piece];
    });
  }, [PAPER_SQUARE.map((point) => [...point])]);
}

function pointIsOnMovingSide(point: FreeCreasePoint, operation: FreeFoldOperation) {
  const distance = signedDistance(point, operation.crease);
  return operation.side === "A" ? distance > EPSILON : distance < -EPSILON;
}

function rotatePointAroundAxis(
  point: FreeFoldPoint3D,
  start: FreeFoldPoint3D,
  end: FreeFoldPoint3D,
  degrees: number,
): FreeFoldPoint3D {
  const axis: FreeFoldPoint3D = [end[0] - start[0], end[1] - start[1], end[2] - start[2]];
  const axisLength = Math.hypot(...axis);
  if (axisLength < EPSILON) return [...point];
  const unit: FreeFoldPoint3D = [axis[0] / axisLength, axis[1] / axisLength, axis[2] / axisLength];
  const vector: FreeFoldPoint3D = [point[0] - start[0], point[1] - start[1], point[2] - start[2]];
  const radians = degrees * Math.PI / 180;
  const cosine = Math.cos(radians);
  const sine = Math.sin(radians);
  const dot = unit[0] * vector[0] + unit[1] * vector[1] + unit[2] * vector[2];
  const cross: FreeFoldPoint3D = [
    unit[1] * vector[2] - unit[2] * vector[1],
    unit[2] * vector[0] - unit[0] * vector[2],
    unit[0] * vector[1] - unit[1] * vector[0],
  ];

  return [
    start[0] + vector[0] * cosine + cross[0] * sine + unit[0] * dot * (1 - cosine),
    start[1] + vector[1] * cosine + cross[1] * sine + unit[1] * dot * (1 - cosine),
    start[2] + vector[2] * cosine + cross[2] * sine + unit[2] * dot * (1 - cosine),
  ];
}

type FoldHinge = { start: FreeFoldPoint3D; end: FreeFoldPoint3D };

function applyFoldTransforms(
  materialPoint: FreeCreasePoint,
  operations: FreeFoldOperation[],
  hinges: FoldHinge[],
) {
  return operations.reduce<FreeFoldPoint3D>((point, operation, index) => {
    if (!pointIsOnMovingSide(materialPoint, operation)) return point;
    const foldSign = (operation.side === "A" ? 1 : -1) * (operation.direction === "valley" ? 1 : -1);
    return rotatePointAroundAxis(point, hinges[index].start, hinges[index].end, operation.angle * foldSign);
  }, [materialPoint[0], 0, materialPoint[1]]);
}

function buildFoldHinges(operations: FreeFoldOperation[]) {
  const hinges: FoldHinge[] = [];
  operations.forEach((operation, index) => {
    const previousOperations = operations.slice(0, index);
    hinges.push({
      start: applyFoldTransforms(operation.crease[0], previousOperations, hinges),
      end: applyFoldTransforms(operation.crease[1], previousOperations, hinges),
    });
  });
  return hinges;
}

export function transformFreeFoldPoint(
  materialPoint: FreeCreasePoint,
  operations: FreeFoldOperation[],
) {
  return applyFoldTransforms(materialPoint, operations, buildFoldHinges(operations));
}

export function buildFreeFoldModel(
  committedOperations: FreeFoldOperation[],
  previewOperations: FreeFoldOperation[],
): FreeFoldRenderedPiece[] {
  const operations = [...committedOperations, ...previewOperations];
  const pieces = splitMaterialPieces(operations);
  const hinges = buildFoldHinges(operations);

  return pieces.map((materialPoints) => {
    const center: FreeCreasePoint = [
      materialPoints.reduce((sum, point) => sum + point[0], 0) / materialPoints.length,
      materialPoints.reduce((sum, point) => sum + point[1], 0) / materialPoints.length,
    ];
    return {
      materialPoints,
      points: materialPoints.map((point) => applyFoldTransforms(point, operations, hinges)),
      previewMoving: previewOperations.some((operation) => pointIsOnMovingSide(center, operation)),
    };
  });
}

function lineIntersectionRatio(first: FreeCrease, second: FreeCrease) {
  const firstDeltaX = first[1][0] - first[0][0];
  const firstDeltaZ = first[1][1] - first[0][1];
  const secondDeltaX = second[1][0] - second[0][0];
  const secondDeltaZ = second[1][1] - second[0][1];
  const denominator = firstDeltaX * secondDeltaZ - firstDeltaZ * secondDeltaX;
  if (Math.abs(denominator) < EPSILON) return null;
  return (
    (second[0][0] - first[0][0]) * secondDeltaZ -
    (second[0][1] - first[0][1]) * secondDeltaX
  ) / denominator;
}

export function buildFreeCreaseLine(
  crease: FreeCrease,
  committedOperations: FreeFoldOperation[],
) {
  const segment = creaseSegmentInsidePaper(crease);
  if (!segment) return [];

  const ratios = [0, 1];
  committedOperations.forEach((operation) => {
    const ratio = lineIntersectionRatio(segment, operation.crease);
    if (ratio !== null && ratio > EPSILON && ratio < 1 - EPSILON) ratios.push(ratio);
  });
  ratios.sort((a, b) => a - b);

  return ratios
    .filter((ratio, index) => index === 0 || Math.abs(ratio - ratios[index - 1]) > EPSILON)
    .map((ratio) => {
      const point: FreeCreasePoint = [
        segment[0][0] + (segment[1][0] - segment[0][0]) * ratio,
        segment[0][1] + (segment[1][1] - segment[0][1]) * ratio,
      ];
      return transformFreeFoldPoint(point, committedOperations);
    });
}
