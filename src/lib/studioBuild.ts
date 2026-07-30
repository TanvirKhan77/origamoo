import {
  buildFreeFoldModel,
  type FreeFoldOperation,
} from "@/lib/freeFold";
import {
  faceIdsAcrossCrease,
  foldFacesAcrossCrease,
  type CreaseGuide,
  type PaperFace,
} from "@/lib/paperMesh";

function operationGuide(operation: FreeFoldOperation, index: number): CreaseGuide {
  return {
    id: `${operation.id}-mesh-guide-${index}`,
    start: [operation.crease[0][0], 0, operation.crease[0][1]],
    end: [operation.crease[1][0], 0, operation.crease[1][1]],
  };
}

export function freeFoldOperationsToFaces(operations: FreeFoldOperation[]): PaperFace[] {
  const pieces = buildFreeFoldModel(operations, []);
  let faceIndex = 1;

  return pieces.flatMap((piece, pieceIndex) => {
    const triangles: PaperFace[] = [];
    for (let index = 1; index < piece.points.length - 1; index += 1) {
      triangles.push({
        id: `moved-${pieceIndex + 1}-face-${faceIndex++}`,
        depth: Math.min(6, operations.length),
        vertices: [
          [...piece.points[0]],
          [...piece.points[index]],
          [...piece.points[index + 1]],
        ],
      });
    }
    return triangles;
  });
}

export function applyFreeFoldOperationsToFaces(
  faces: PaperFace[],
  operations: FreeFoldOperation[],
) {
  return operations.reduce((currentFaces, operation, index) => {
    const direction = operation.direction === "valley" ? 1 : -1;
    return foldFacesAcrossCrease(
      currentFaces,
      operationGuide(operation, index),
      operation.angle * direction,
      operation.side,
    );
  }, faces);
}

export function focusedFaceIdsForOperations(
  faces: PaperFace[],
  operations: FreeFoldOperation[],
) {
  const focused = new Set<string>();
  operations.forEach((operation, index) => {
    faceIdsAcrossCrease(faces, operationGuide(operation, index), operation.side)
      .forEach((faceId) => focused.add(faceId));
  });
  return [...focused];
}
