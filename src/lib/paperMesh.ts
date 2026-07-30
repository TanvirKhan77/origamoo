import * as THREE from "three";

export type PaperPoint = [number, number, number];
export type MeshSnapMode = "off" | "grid" | "vertex" | "edge";
export type MeshSymmetryCount = 1 | 2 | 4 | 8;
export type PaperCurveAxis = "x" | "z";
export type PaperCurveFocus = [number, number];

export type PaperFace = {
  id: string;
  vertices: [PaperPoint, PaperPoint, PaperPoint];
  depth: number;
};

export type CreaseGuide = {
  id: string;
  start: PaperPoint;
  end: PaperPoint;
};

export function createInitialPaper(): PaperFace[] {
  return [
    {
      id: "face-1",
      depth: 0,
      vertices: [
        [-2, 0, -2],
        [2, 0, -2],
        [2, 0, 2],
      ],
    },
    {
      id: "face-2",
      depth: 0,
      vertices: [
        [-2, 0, -2],
        [2, 0, 2],
        [-2, 0, 2],
      ],
    },
  ];
}

export function cloneFaces(faces: PaperFace[]): PaperFace[] {
  return faces.map((face) => ({
    ...face,
    vertices: face.vertices.map((point) => [...point] as PaperPoint) as PaperFace["vertices"],
  }));
}

export function pointKey(point: PaperPoint) {
  return point.map((value) => value.toFixed(4)).join(":");
}

export function uniqueVertices(faces: PaperFace[]) {
  const vertices = new Map<string, PaperPoint>();
  faces.forEach((face) => {
    face.vertices.forEach((point) => vertices.set(pointKey(point), point));
  });
  return [...vertices.entries()].map(([key, point]) => ({ key, point }));
}

export function rotatePointAroundLine(
  point: PaperPoint,
  start: PaperPoint,
  end: PaperPoint,
  degrees: number,
): PaperPoint {
  const origin = new THREE.Vector3(...start);
  const axis = new THREE.Vector3(...end).sub(origin);
  if (axis.lengthSq() < 0.000001) return [...point];
  axis.normalize();
  const rotated = new THREE.Vector3(...point)
    .sub(origin)
    .applyAxisAngle(axis, THREE.MathUtils.degToRad(degrees))
    .add(origin);
  return [rotated.x, rotated.y, rotated.z];
}

export function rotateFaceAroundEdge(face: PaperFace, edge: number, degrees: number): PaperFace {
  const start = face.vertices[edge % 3];
  const end = face.vertices[(edge + 1) % 3];
  return {
    ...face,
    vertices: face.vertices.map((point) =>
      rotatePointAroundLine(point, start, end, degrees),
    ) as PaperFace["vertices"],
  };
}

function edgeKey(start: PaperPoint, end: PaperPoint) {
  return [pointKey(start), pointKey(end)].sort().join("|");
}

function edgeConnectedFaceIds(faces: PaperFace[], sourceFaceId: string) {
  const ownersByEdge = new Map<string, string[]>();

  faces.forEach((face) => {
    face.vertices.forEach((point, index) => {
      const key = edgeKey(point, face.vertices[(index + 1) % 3]);
      const owners = ownersByEdge.get(key) ?? [];
      owners.push(face.id);
      ownersByEdge.set(key, owners);
    });
  });

  const neighbors = new Map<string, Set<string>>();
  ownersByEdge.forEach((owners) => {
    owners.forEach((owner) => {
      const adjacent = neighbors.get(owner) ?? new Set<string>();
      owners.forEach((candidate) => {
        if (candidate !== owner) adjacent.add(candidate);
      });
      neighbors.set(owner, adjacent);
    });
  });

  const connected = new Set<string>();
  const pending = [sourceFaceId];
  while (pending.length > 0) {
    const faceId = pending.pop()!;
    if (connected.has(faceId)) continue;
    connected.add(faceId);
    neighbors.get(faceId)?.forEach((neighbor) => {
      if (!connected.has(neighbor)) pending.push(neighbor);
    });
  }

  return connected;
}

export function foldConnectedFacesAroundEdge(
  faces: PaperFace[],
  sourceFaceId: string,
  edge: number,
  degrees: number,
): { faces: PaperFace[]; foldedFaceIds: string[] } {
  const sourceFace = faces.find((face) => face.id === sourceFaceId);
  if (!sourceFace || degrees === 0) return { faces, foldedFaceIds: [] };

  const hingeIndex = ((edge % 3) + 3) % 3;
  const start = sourceFace.vertices[hingeIndex];
  const end = sourceFace.vertices[(hingeIndex + 1) % 3];
  const opposite = sourceFace.vertices[(hingeIndex + 2) % 3];
  const origin = new THREE.Vector3(...start);
  const axis = new THREE.Vector3(...end).sub(origin);
  if (axis.lengthSq() < 0.000001) return { faces, foldedFaceIds: [] };
  axis.normalize();

  // The selected face establishes which side of the hinge is the moving flap.
  // Projecting its opposite vertex off the hinge gives a stable 3D side test,
  // including after earlier folds have moved the paper out of the X/Z plane.
  const movingSide = new THREE.Vector3(...opposite).sub(origin);
  movingSide.addScaledVector(axis, -movingSide.dot(axis));
  if (movingSide.lengthSq() < 0.000001) return { faces, foldedFaceIds: [] };
  movingSide.normalize();

  const connectedFaceIds = edgeConnectedFaceIds(faces, sourceFaceId);
  const transformedVertices = new Map<string, { point: PaperPoint; moved: boolean }>();
  const foldedFaceIds = new Set<string>();

  const nextFaces = faces.map((face) => {
    if (!connectedFaceIds.has(face.id)) return face;

    let faceMoved = false;
    const vertices = face.vertices.map((point) => {
      const key = pointKey(point);
      const cached = transformedVertices.get(key);
      if (cached) {
        if (cached.moved) faceMoved = true;
        return cached.point;
      }

      const offset = new THREE.Vector3(...point).sub(origin);
      const isOnMovingSide = offset.dot(movingSide) > 0.00005;
      const nextPoint = isOnMovingSide
        ? rotatePointAroundLine(point, start, end, degrees)
        : point;
      transformedVertices.set(key, { point: nextPoint, moved: isOnMovingSide });
      if (isOnMovingSide) faceMoved = true;
      return nextPoint;
    }) as PaperFace["vertices"];

    if (!faceMoved) return face;
    foldedFaceIds.add(face.id);
    return { ...face, vertices };
  });

  return { faces: nextFaces, foldedFaceIds: [...foldedFaceIds] };
}

function triangleArea(a: PaperPoint, b: PaperPoint, c: PaperPoint) {
  const ab = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
  const ac = new THREE.Vector3(...c).sub(new THREE.Vector3(...a));
  return ab.cross(ac).length() * 0.5;
}

export function subdivideFaceAt(
  face: PaperFace,
  point: PaperPoint,
  ids: [string, string, string],
): PaperFace[] | null {
  const [a, b, c] = face.vertices;
  if (
    face.depth >= 7 ||
    triangleArea(a, b, point) < 0.0015 ||
    triangleArea(b, c, point) < 0.0015 ||
    triangleArea(c, a, point) < 0.0015
  ) {
    return null;
  }

  return [
    { id: ids[0], depth: face.depth + 1, vertices: [a, b, point] },
    { id: ids[1], depth: face.depth + 1, vertices: [b, c, point] },
    { id: ids[2], depth: face.depth + 1, vertices: [c, a, point] },
  ];
}

function subdivideFacesAtSharedMidpoints(faces: PaperFace[]): PaperFace[] {
  const midpointCache = new Map<string, PaperPoint>();
  const midpoint = (start: PaperPoint, end: PaperPoint) => {
    const key = edgeKey(start, end);
    const cached = midpointCache.get(key);
    if (cached) return cached;
    const point: PaperPoint = [
      (start[0] + end[0]) * 0.5,
      (start[1] + end[1]) * 0.5,
      (start[2] + end[2]) * 0.5,
    ];
    midpointCache.set(key, point);
    return point;
  };

  return faces.flatMap((face) => {
    const [a, b, c] = face.vertices;
    const ab = midpoint(a, b);
    const bc = midpoint(b, c);
    const ca = midpoint(c, a);
    const depth = face.depth + 1;
    return [
      { id: `${face.id}-curve-a`, depth, vertices: [a, ab, ca] },
      { id: `${face.id}-curve-b`, depth, vertices: [ab, b, bc] },
      { id: `${face.id}-curve-c`, depth, vertices: [ca, bc, c] },
      { id: `${face.id}-curve-d`, depth, vertices: [ab, bc, ca] },
    ];
  });
}

function hasLongCurveEdge(faces: PaperFace[]) {
  const vertices = uniqueVertices(faces);
  if (vertices.length === 0) return false;
  const xCoordinates = vertices.map(({ point }) => point[0]);
  const zCoordinates = vertices.map(({ point }) => point[2]);
  const xSpan = Math.max(...xCoordinates) - Math.min(...xCoordinates);
  const zSpan = Math.max(...zCoordinates) - Math.min(...zCoordinates);
  const xLimit = Math.max(0.0001, xSpan * 0.51);
  const zLimit = Math.max(0.0001, zSpan * 0.51);

  return faces.some((face) =>
    face.vertices.some((start, index) => {
      const end = face.vertices[(index + 1) % 3];
      return Math.abs(end[0] - start[0]) > xLimit || Math.abs(end[2] - start[2]) > zLimit;
    }),
  );
}

export function preparePaperFacesForCurve(faces: PaperFace[]): PaperFace[] {
  let prepared = cloneFaces(faces);
  let passes = 0;

  // Refining shared edges is essential here: face-center subdivision leaves the
  // original sheet diagonal untouched, so it stays straight while nearby facets bend.
  while (
    passes < 2 &&
    prepared.length * 4 <= 360 &&
    (prepared.length < 24 || hasLongCurveEdge(prepared))
  ) {
    prepared = subdivideFacesAtSharedMidpoints(prepared);
    passes += 1;
  }

  return prepared;
}

export function moveSharedVertex(
  faces: PaperFace[],
  from: PaperPoint,
  delta: PaperPoint,
): { faces: PaperFace[]; point: PaperPoint } {
  const nextPoint: PaperPoint = [from[0] + delta[0], from[1] + delta[1], from[2] + delta[2]];
  const source = new THREE.Vector3(...from);
  return {
    point: nextPoint,
    faces: faces.map((face) => ({
      ...face,
      vertices: face.vertices.map((point) =>
        new THREE.Vector3(...point).distanceTo(source) < 0.0005 ? nextPoint : point,
      ) as PaperFace["vertices"],
    })),
  };
}

export function moveSharedVertices(
  faces: PaperFace[],
  fromPoints: PaperPoint[],
  delta: PaperPoint,
): { faces: PaperFace[]; points: PaperPoint[] } {
  const moves = new Map<string, PaperPoint>();
  fromPoints.slice(0, 2).forEach((from) => {
    moves.set(pointKey(from), [
      from[0] + delta[0],
      from[1] + delta[1],
      from[2] + delta[2],
    ]);
  });
  return {
    points: fromPoints.slice(0, 2).map((point) => moves.get(pointKey(point)) ?? [...point]),
    faces: faces.map((face) => ({
      ...face,
      vertices: face.vertices.map((point) => moves.get(pointKey(point)) ?? point) as PaperFace["vertices"],
    })),
  };
}

export function curvePaperFaces(
  faces: PaperFace[],
  axis: PaperCurveAxis,
  amount: number,
  focus?: PaperCurveFocus,
  spread = 1,
): PaperFace[] {
  if (Math.abs(amount) < 0.000001 || faces.length === 0) return cloneFaces(faces);

  const curve = createPaperCurveInfluence(faces, axis, focus, spread);
  const curvedPoints = new Map<string, PaperPoint>();

  return faces.map((face) => ({
    ...face,
    vertices: face.vertices.map((point) => {
      const key = pointKey(point);
      const cached = curvedPoints.get(key);
      if (cached) return cached;
      const nextPoint: PaperPoint = [
        point[0],
        point[1] + amount * curve.influence(point),
        point[2],
      ];
      curvedPoints.set(key, nextPoint);
      return nextPoint;
    }) as PaperFace["vertices"],
  }));
}

function createPaperCurveInfluence(
  faces: PaperFace[],
  axis: PaperCurveAxis,
  focus?: PaperCurveFocus,
  spread = 1,
) {
  const vertices = uniqueVertices(faces).map(({ point }) => point);
  const xCoordinates = vertices.map((point) => point[0]);
  const zCoordinates = vertices.map((point) => point[2]);
  const minimumX = Math.min(...xCoordinates);
  const maximumX = Math.max(...xCoordinates);
  const minimumZ = Math.min(...zCoordinates);
  const maximumZ = Math.max(...zCoordinates);
  const centerX = (minimumX + maximumX) * 0.5;
  const centerZ = (minimumZ + maximumZ) * 0.5;
  const focusX = THREE.MathUtils.clamp(focus?.[0] ?? centerX, minimumX, maximumX);
  const focusZ = THREE.MathUtils.clamp(focus?.[1] ?? centerZ, minimumZ, maximumZ);
  const safeSpread = THREE.MathUtils.clamp(spread, 0.4, 2);
  const halfX = Math.max(0.0001, (maximumX - minimumX) * 0.5);
  const halfZ = Math.max(0.0001, (maximumZ - minimumZ) * 0.5);
  const alongRadius = (axis === "x" ? halfX : halfZ) * safeSpread;
  const acrossRadius = (axis === "x" ? halfZ : halfX) * Math.min(2.5, safeSpread * 1.7);

  return {
    focus: [focusX, focusZ] as PaperCurveFocus,
    influence(point: PaperPoint) {
      const alongDistance = axis === "x" ? point[0] - focusX : point[2] - focusZ;
      const acrossDistance = axis === "x" ? point[2] - focusZ : point[0] - focusX;
      const along = alongDistance / Math.max(0.0001, alongRadius);
      const across = acrossDistance / Math.max(0.0001, acrossRadius);
      const alongInfluence = Math.max(0, 1 - along * along);
      const acrossInfluence = Math.max(0, 1 - across * across);
      return alongInfluence * acrossInfluence;
    },
  };
}

export function curveAffectedFaceIds(
  faces: PaperFace[],
  axis: PaperCurveAxis,
  focus?: PaperCurveFocus,
  spread = 1,
) {
  if (faces.length === 0) return [];
  const curve = createPaperCurveInfluence(faces, axis, focus, spread);
  return faces
    .filter((face) =>
      curve.influence(faceCentroid(face)) > 0.02 ||
      face.vertices.some((point) => curve.influence(point) > 0.02),
    )
    .map((face) => face.id);
}

export function foldFacesAcrossCrease(
  faces: PaperFace[],
  crease: CreaseGuide,
  degrees: number,
  side: "A" | "B",
) {
  const lineX = crease.end[0] - crease.start[0];
  const lineZ = crease.end[2] - crease.start[2];

  return faces.map((face) => {
    const centerX = face.vertices.reduce((sum, point) => sum + point[0], 0) / 3;
    const centerZ = face.vertices.reduce((sum, point) => sum + point[2], 0) / 3;
    const signed = lineX * (centerZ - crease.start[2]) - lineZ * (centerX - crease.start[0]);
    const onChosenSide = side === "A" ? signed >= 0 : signed < 0;
    if (!onChosenSide) return face;

    return {
      ...face,
      vertices: face.vertices.map((point) =>
        rotatePointAroundLine(point, crease.start, crease.end, degrees),
      ) as PaperFace["vertices"],
    };
  });
}

function signedDistanceFromCrease(point: PaperPoint, crease: CreaseGuide) {
  const lineX = crease.end[0] - crease.start[0];
  const lineZ = crease.end[2] - crease.start[2];
  return lineX * (point[2] - crease.start[2]) - lineZ * (point[0] - crease.start[0]);
}

export function faceIdsAcrossCrease(
  faces: PaperFace[],
  crease: CreaseGuide,
  side: "A" | "B",
) {
  return faces
    .filter((face) => {
      const signed = signedDistanceFromCrease(faceCentroid(face), crease);
      return side === "A" ? signed >= -0.000001 : signed < 0.000001;
    })
    .map((face) => face.id);
}

function interpolateAtCrease(
  start: PaperPoint,
  end: PaperPoint,
  startDistance: number,
  endDistance: number,
): PaperPoint {
  const ratio = startDistance / (startDistance - endDistance);
  return [
    start[0] + (end[0] - start[0]) * ratio,
    start[1] + (end[1] - start[1]) * ratio,
    start[2] + (end[2] - start[2]) * ratio,
  ];
}

export function cutFacesAcrossCrease(
  faces: PaperFace[],
  crease: CreaseGuide,
  sideToRemove: "A" | "B",
  createId: () => string,
): { faces: PaperFace[]; createdFaceIds: string[]; cutFaceCount: number } {
  const lineLength = Math.hypot(
    crease.end[0] - crease.start[0],
    crease.end[2] - crease.start[2],
  );
  if (lineLength < 0.000001) return { faces, createdFaceIds: [], cutFaceCount: 0 };

  const createdFaceIds: string[] = [];
  let cutFaceCount = 0;
  const epsilon = 0.000001;
  const keepPoint = (distance: number) => sideToRemove === "A"
    ? distance <= epsilon
    : distance >= -epsilon;

  const nextFaces = faces.flatMap((face): PaperFace[] => {
    const distances = face.vertices.map((point) => signedDistanceFromCrease(point, crease));
    const keptVertices = distances.filter(keepPoint).length;
    if (keptVertices === 3) return [face];
    cutFaceCount += 1;
    if (keptVertices === 0) return [];

    const clipped: PaperPoint[] = [];
    face.vertices.forEach((current, index) => {
      const previousIndex = (index + face.vertices.length - 1) % face.vertices.length;
      const previous = face.vertices[previousIndex];
      const currentDistance = distances[index];
      const previousDistance = distances[previousIndex];
      const currentKept = keepPoint(currentDistance);
      const previousKept = keepPoint(previousDistance);

      if (currentKept && !previousKept) {
        clipped.push(interpolateAtCrease(previous, current, previousDistance, currentDistance));
      }
      if (currentKept) clipped.push(current);
      if (!currentKept && previousKept) {
        clipped.push(interpolateAtCrease(previous, current, previousDistance, currentDistance));
      }
    });

    const deduplicated = clipped.filter((point, index) => {
      const previous = clipped[(index + clipped.length - 1) % clipped.length];
      return new THREE.Vector3(...point).distanceTo(new THREE.Vector3(...previous)) > 0.00001;
    });
    if (deduplicated.length < 3) return [];

    const pieces: PaperFace[] = [];
    for (let index = 1; index < deduplicated.length - 1; index += 1) {
      const vertices = [deduplicated[0], deduplicated[index], deduplicated[index + 1]] as PaperFace["vertices"];
      if (triangleArea(...vertices) < 0.00001) continue;
      const id = createId();
      createdFaceIds.push(id);
      pieces.push({ id, depth: face.depth, vertices });
    }
    return pieces;
  });

  return { faces: nextFaces, createdFaceIds, cutFaceCount };
}

export function faceCentroid(face: PaperFace): PaperPoint {
  return [
    face.vertices.reduce((sum, point) => sum + point[0], 0) / 3,
    face.vertices.reduce((sum, point) => sum + point[1], 0) / 3,
    face.vertices.reduce((sum, point) => sum + point[2], 0) / 3,
  ];
}

function closestPointOnSegment(point: PaperPoint, start: PaperPoint, end: PaperPoint) {
  const source = new THREE.Vector3(...point);
  const segmentStart = new THREE.Vector3(...start);
  const segment = new THREE.Vector3(...end).sub(segmentStart);
  const lengthSquared = segment.lengthSq();
  if (lengthSquared < 0.000001) return { point: [...start] as PaperPoint, ratio: 0, distance: source.distanceTo(segmentStart) };
  const ratio = THREE.MathUtils.clamp(source.sub(segmentStart).dot(segment) / lengthSquared, 0, 1);
  const result = segmentStart.addScaledVector(segment, ratio);
  return {
    point: [result.x, result.y, result.z] as PaperPoint,
    ratio,
    distance: result.distanceTo(new THREE.Vector3(...point)),
  };
}

export function snapPointToMesh(
  point: PaperPoint,
  faces: PaperFace[],
  mode: MeshSnapMode,
  gridSize: number,
): PaperPoint {
  if (mode === "off") return [...point];
  if (mode === "grid") {
    return [
      Math.round(point[0] / gridSize) * gridSize,
      point[1],
      Math.round(point[2] / gridSize) * gridSize,
    ];
  }

  const threshold = Math.max(0.28, gridSize * 1.5);
  if (mode === "vertex") {
    const nearest = uniqueVertices(faces).reduce<{ point: PaperPoint; distance: number } | null>((best, vertex) => {
      const distance = new THREE.Vector3(...vertex.point).distanceTo(new THREE.Vector3(...point));
      return !best || distance < best.distance ? { point: vertex.point, distance } : best;
    }, null);
    return nearest && nearest.distance <= threshold
      ? [...nearest.point] as PaperPoint
      : [...point] as PaperPoint;
  }

  const visitedEdges = new Set<string>();
  const edgeCandidates: { point: PaperPoint; distance: number }[] = [];
  faces.forEach((face) => {
    face.vertices.forEach((start, index) => {
      const end = face.vertices[(index + 1) % 3];
      const key = edgeKey(start, end);
      if (visitedEdges.has(key)) return;
      visitedEdges.add(key);
      const candidate = closestPointOnSegment(point, start, end);
      edgeCandidates.push({ point: candidate.point, distance: candidate.distance });
    });
  });
  edgeCandidates.sort((a, b) => a.distance - b.distance);
  const nearestEdge = edgeCandidates[0];
  return nearestEdge && nearestEdge.distance <= threshold
    ? [...nearestEdge.point] as PaperPoint
    : [...point] as PaperPoint;
}

export function splitFacesAtPoint(
  faces: PaperFace[],
  sourceFaceId: string,
  point: PaperPoint,
  createId: () => string,
): { faces: PaperFace[]; createdFaceIds: string[]; splitFaceCount: number } | null {
  const source = faces.find((face) => face.id === sourceFaceId);
  if (!source || source.depth >= 7) return null;

  const edgeCandidate = source.vertices.reduce<{
    edge: number;
    point: PaperPoint;
    ratio: number;
    distance: number;
  } | null>((best, start, edge) => {
    const candidate = closestPointOnSegment(point, start, source.vertices[(edge + 1) % 3]);
    return !best || candidate.distance < best.distance ? { edge, ...candidate } : best;
  }, null);

  if (
    edgeCandidate &&
    edgeCandidate.distance <= 0.015 &&
    edgeCandidate.ratio > 0.015 &&
    edgeCandidate.ratio < 0.985
  ) {
    const edgeStart = source.vertices[edgeCandidate.edge];
    const edgeEnd = source.vertices[(edgeCandidate.edge + 1) % 3];
    const sharedEdgeKey = edgeKey(edgeStart, edgeEnd);
    const targetIds = new Set(
      faces
        .filter((face) => face.vertices.some((start, index) => edgeKey(start, face.vertices[(index + 1) % 3]) === sharedEdgeKey))
        .map((face) => face.id),
    );
    const createdFaceIds: string[] = [];
    const nextFaces = faces.flatMap((face) => {
      if (!targetIds.has(face.id)) return [face];
      const edge = face.vertices.findIndex((start, index) => edgeKey(start, face.vertices[(index + 1) % 3]) === sharedEdgeKey);
      if (edge < 0 || face.depth >= 7) return [face];
      const a = face.vertices[edge];
      const b = face.vertices[(edge + 1) % 3];
      const c = face.vertices[(edge + 2) % 3];
      const firstId = createId();
      const secondId = createId();
      createdFaceIds.push(firstId, secondId);
      return [
        { id: firstId, depth: face.depth + 1, vertices: [a, edgeCandidate.point, c] as PaperFace["vertices"] },
        { id: secondId, depth: face.depth + 1, vertices: [edgeCandidate.point, b, c] as PaperFace["vertices"] },
      ];
    });
    return { faces: nextFaces, createdFaceIds, splitFaceCount: targetIds.size };
  }

  const [a, b, c] = source.vertices;
  const sourceArea = triangleArea(a, b, c);
  const dividedArea = triangleArea(a, b, point) + triangleArea(b, c, point) + triangleArea(c, a, point);
  if (Math.abs(dividedArea - sourceArea) > Math.max(0.0001, sourceArea * 0.001)) return null;

  const ids: [string, string, string] = [createId(), createId(), createId()];
  const pieces = subdivideFaceAt(source, point, ids);
  if (!pieces) return null;
  return {
    faces: faces.flatMap((face) => face.id === sourceFaceId ? pieces : [face]),
    createdFaceIds: ids,
    splitFaceCount: 1,
  };
}

export function symmetricPaperPoints(point: PaperPoint, count: MeshSymmetryCount) {
  return Array.from({ length: count }, (_, index): PaperPoint => {
    const radians = index * Math.PI * 2 / count;
    const cosine = Math.cos(radians);
    const sine = Math.sin(radians);
    return [
      point[0] * cosine - point[2] * sine,
      point[1],
      point[0] * sine + point[2] * cosine,
    ];
  });
}

export function symmetricFaceIds(
  faces: PaperFace[],
  sourceFaceId: string,
  count: MeshSymmetryCount,
) {
  const source = faces.find((face) => face.id === sourceFaceId);
  if (!source) return [];
  const targets = symmetricPaperPoints(faceCentroid(source), count);
  const selected = new Set<string>();
  targets.forEach((target) => {
    const nearestId = closestFaceIdToPoint(faces, target);
    if (nearestId) selected.add(nearestId);
  });
  return [...selected];
}

export function closestFaceIdToPoint(faces: PaperFace[], point: PaperPoint) {
  const nearest = faces.reduce<{ id: string; distance: number } | null>((best, face) => {
    const distance = new THREE.Vector3(...faceCentroid(face)).distanceTo(new THREE.Vector3(...point));
    return !best || distance < best.distance ? { id: face.id, distance } : best;
  }, null);
  return nearest?.id ?? null;
}
