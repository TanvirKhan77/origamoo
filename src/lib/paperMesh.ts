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
