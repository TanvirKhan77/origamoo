import * as THREE from "three";

export type PaperPoint = [number, number, number];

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

export function faceCentroid(face: PaperFace): PaperPoint {
  return [
    face.vertices.reduce((sum, point) => sum + point[0], 0) / 3,
    face.vertices.reduce((sum, point) => sum + point[1], 0) / 3,
    face.vertices.reduce((sum, point) => sum + point[2], 0) / 3,
  ];
}
