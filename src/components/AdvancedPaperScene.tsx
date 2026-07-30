"use client";

import { ContactShadows, Edges, Line, OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useMemo } from "react";
import * as THREE from "three";
import {
  type CreaseGuide,
  type PaperFace,
  type PaperPoint,
  foldConnectedFacesAroundEdge,
  uniqueVertices,
} from "@/lib/paperMesh";

export type AdvancedTool = "select" | "subdivide" | "crease" | "corner" | "curve" | "vertex" | "measure" | "delete";
const CLOSED_FOLD_MIN_ANGLE = 179.5;

type AdvancedPaperSceneProps = {
  faces: PaperFace[];
  color: string;
  selectedFaceId: string | null;
  symmetryFaceIds: string[];
  focusedFaceIds: string[];
  selectedVertices: PaperPoint[];
  curveFocus: [number, number];
  paperScale: [number, number];
  activeTool: AdvancedTool;
  previewAngle: number;
  hingeEdge: number;
  foldDirection: "valley" | "mountain";
  creases: CreaseGuide[];
  creaseDraftStart: PaperPoint | null;
  measurementStart: PaperPoint | null;
  measurementEnd: PaperPoint | null;
  showGrid: boolean;
  onFaceClick: (faceId: string, point: PaperPoint) => void;
  onVertexClick: (point: PaperPoint) => void;
};

function shade(color: string, amount: number) {
  return new THREE.Color(color).offsetHSL(0, 0, amount).getStyle();
}

function FaceMesh({
  face,
  color,
  selected,
  focused,
  onClick,
}: {
  face: PaperFace;
  color: string;
  selected: boolean;
  focused: boolean;
  onClick: (point: PaperPoint) => void;
}) {
  const geometry = useMemo(() => {
    const next = new THREE.BufferGeometry();
    next.setAttribute("position", new THREE.Float32BufferAttribute(face.vertices.flat(), 3));
    next.computeVertexNormals();
    return next;
  }, [face]);

  return (
    <group>
      <mesh
        geometry={geometry}
        castShadow
        receiveShadow
        onClick={(event) => {
          event.stopPropagation();
          const localPoint = event.object.worldToLocal(event.point.clone());
          onClick([localPoint.x, localPoint.y, localPoint.z]);
        }}
      >
        <meshStandardMaterial
          color={focused ? "#d99a95" : selected ? shade(color, 0.1) : shade(color, (face.depth % 3) * 0.018)}
          emissive={focused ? "#b21e2b" : selected ? "#485788" : "#000000"}
          emissiveIntensity={focused ? 0.22 : selected ? 0.09 : 0}
          roughness={0.88}
          side={THREE.DoubleSide}
        />
        <Edges
          color={focused ? "#8d111d" : selected ? "#485788" : "#6e625a"}
          transparent
          opacity={focused ? 1 : selected ? 0.9 : 0.22}
        />
      </mesh>
      {selected && (
        <>
          <Line points={[face.vertices[0], face.vertices[1]]} color="#b21e2b" lineWidth={3} />
          <Line points={[face.vertices[1], face.vertices[2]]} color="#485788" lineWidth={3} />
          <Line points={[face.vertices[2], face.vertices[0]]} color="#a47614" lineWidth={3} />
        </>
      )}
    </group>
  );
}

function ClosedMeshCreaseShadow({ start, end }: { start: PaperPoint; end: PaperPoint }) {
  const points: [PaperPoint, PaperPoint] = [
    [start[0], start[1] + 0.024, start[2]],
    [end[0], end[1] + 0.024, end[2]],
  ];
  return (
    <group renderOrder={4}>
      <Line points={points} color="#211a18" lineWidth={10} transparent opacity={0.07} depthWrite={false} />
      <Line points={points} color="#2e2522" lineWidth={5} transparent opacity={0.16} depthWrite={false} />
      <Line points={points} color="#372c28" lineWidth={1.5} transparent opacity={0.68} depthWrite={false} />
    </group>
  );
}

function Scene({
  faces,
  color,
  selectedFaceId,
  symmetryFaceIds,
  focusedFaceIds,
  selectedVertices,
  curveFocus = [0, 0],
  paperScale = [1, 1],
  activeTool,
  previewAngle,
  hingeEdge,
  foldDirection,
  creases,
  creaseDraftStart,
  measurementStart,
  measurementEnd,
  showGrid,
  onFaceClick,
  onVertexClick,
}: AdvancedPaperSceneProps) {
  const vertices = useMemo(() => uniqueVertices(faces), [faces]);
  const foldPreview = useMemo(() => {
    if (!selectedFaceId) return { faces, hinges: [], activeFaceIds: [] as string[] };
    const degrees = previewAngle * (foldDirection === "valley" ? 1 : -1);
    const hinges: { id: string; start: PaperPoint; end: PaperPoint }[] = [];
    const activeFaceIds = new Set<string>();
    let nextFaces = faces;
    symmetryFaceIds.forEach((faceId) => {
      const sourceFace = nextFaces.find((face) => face.id === faceId);
      if (sourceFace) {
        hinges.push({
          id: `${faceId}-closed-hinge`,
          start: sourceFace.vertices[hingeEdge % 3],
          end: sourceFace.vertices[(hingeEdge + 1) % 3],
        });
      }
      const focusResult = foldConnectedFacesAroundEdge(nextFaces, faceId, hingeEdge, degrees || 0.001);
      focusResult.foldedFaceIds.forEach((activeFaceId) => activeFaceIds.add(activeFaceId));
      if (previewAngle !== 0) nextFaces = focusResult.faces;
    });
    return { faces: nextFaces, hinges, activeFaceIds: [...activeFaceIds] };
  }, [faces, foldDirection, hingeEdge, previewAngle, selectedFaceId, symmetryFaceIds]);
  const renderedFaces = foldPreview.faces;
  const activeFaceIds = useMemo(
    () => new Set([...focusedFaceIds, ...(activeTool === "select" ? foldPreview.activeFaceIds : [])]),
    [activeTool, focusedFaceIds, foldPreview.activeFaceIds],
  );
  const curveFocusY = useMemo(() => {
    if (renderedFaces.length === 0) return 0.08;
    const closest = uniqueVertices(renderedFaces).reduce(
      (best, vertex) => {
        const distance = Math.hypot(vertex.point[0] - curveFocus[0], vertex.point[2] - curveFocus[1]);
        return distance < best.distance ? { distance, y: vertex.point[1] } : best;
      },
      { distance: Number.POSITIVE_INFINITY, y: 0 },
    );
    return closest.y + 0.085;
  }, [curveFocus, renderedFaces]);

  return (
    <>
      <ambientLight intensity={1.55} />
      <hemisphereLight args={["#fff8e9", "#8e8176", 1.45]} />
      <directionalLight position={[4, 8, 5]} intensity={2.5} castShadow shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[-4, 3, -3]} intensity={0.65} color="#ccd8f2" />

      <group scale={[paperScale[0], 1, paperScale[1]]}>
        {renderedFaces.map((face) => (
          <FaceMesh
            key={face.id}
            face={face}
            color={color}
            selected={symmetryFaceIds.includes(face.id)}
            focused={activeFaceIds.has(face.id)}
            onClick={(point) => onFaceClick(face.id, point)}
          />
        ))}

        {previewAngle >= CLOSED_FOLD_MIN_ANGLE && foldPreview.hinges.map((hinge) => (
          <ClosedMeshCreaseShadow key={hinge.id} start={hinge.start} end={hinge.end} />
        ))}

        {creases.map((crease, index) => (
          <Line
            key={crease.id}
            points={[crease.start, crease.end]}
            color={index === creases.length - 1 ? "#b21e2b" : "#9a817d"}
            lineWidth={index === creases.length - 1 ? 3 : 1.5}
            dashed
            dashSize={0.12}
            gapSize={0.08}
          />
        ))}

        {activeTool === "delete" && creases.flatMap((crease) => ([
          { key: `${crease.id}-start`, point: crease.start, color: "#485788" },
          { key: `${crease.id}-end`, point: crease.end, color: "#b21e2b" },
        ])).map((handle) => (
          <mesh key={handle.key} position={handle.point}>
            <sphereGeometry args={[0.055, 16, 16]} />
            <meshStandardMaterial color={handle.color} emissive={handle.color} emissiveIntensity={0.28} />
          </mesh>
        ))}

        {creaseDraftStart && (
          <mesh position={creaseDraftStart}>
            <sphereGeometry args={[0.07, 16, 16]} />
            <meshStandardMaterial color="#b21e2b" emissive="#b21e2b" emissiveIntensity={0.25} />
          </mesh>
        )}

        {measurementStart && (
          <mesh position={measurementStart}>
            <sphereGeometry args={[0.065, 16, 16]} />
            <meshStandardMaterial color="#485788" emissive="#485788" emissiveIntensity={0.25} />
          </mesh>
        )}

        {measurementStart && measurementEnd && (
          <>
            <Line points={[measurementStart, measurementEnd]} color="#485788" lineWidth={2.4} />
            <mesh position={measurementEnd}>
              <sphereGeometry args={[0.065, 16, 16]} />
              <meshStandardMaterial color="#b21e2b" emissive="#b21e2b" emissiveIntensity={0.25} />
            </mesh>
          </>
        )}

        {activeTool === "vertex" &&
          vertices.map(({ key, point }) => {
            const selectedIndex = selectedVertices.findIndex(
              (selectedPoint) => new THREE.Vector3(...selectedPoint).distanceTo(new THREE.Vector3(...point)) < 0.0005,
            );
            const isSelected = selectedIndex >= 0;
            const selectedColor = selectedIndex === 1 ? "#485788" : "#b21e2b";
            return (
              <mesh
                key={key}
                position={point}
                onClick={(event) => {
                  event.stopPropagation();
                  onVertexClick([...point]);
                }}
              >
                <sphereGeometry args={[isSelected ? 0.105 : 0.065, 16, 16]} />
                <meshStandardMaterial
                  color={isSelected ? selectedColor : "#fffaf0"}
                  emissive={isSelected ? selectedColor : "#000000"}
                  emissiveIntensity={isSelected ? 0.38 : 0}
                />
              </mesh>
            );
          })}

        {activeTool === "curve" && (
          <group position={[curveFocus[0], curveFocusY, curveFocus[1]]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.09, 0.145, 32]} />
              <meshBasicMaterial color="#b21e2b" side={THREE.DoubleSide} transparent opacity={0.92} />
            </mesh>
            <mesh>
              <sphereGeometry args={[0.045, 16, 16]} />
              <meshStandardMaterial color="#fff8f4" emissive="#b21e2b" emissiveIntensity={0.55} />
            </mesh>
          </group>
        )}
      </group>

      {showGrid && <gridHelper args={[12, 24, "#b9aa9c", "#ded6ca"]} position={[0, -1.28, 0]} />}
      <ContactShadows position={[0, -1.25, 0]} opacity={0.3} scale={10} blur={2.8} far={6} />
      <OrbitControls
        makeDefault
        enablePan={false}
        minDistance={3.8}
        maxDistance={10}
        minPolarAngle={0.2}
        maxPolarAngle={Math.PI / 2.02}
        target={[0, 0.15, 0]}
      />
    </>
  );
}

export function AdvancedPaperScene(props: AdvancedPaperSceneProps) {
  return (
    <div className="canvas-shell advanced-canvas">
      <Canvas
        camera={{ position: [4.9, 4.2, 5.8], fov: 39 }}
        dpr={[1, 1.7]}
        shadows
        gl={{ antialias: true, alpha: true }}
        fallback={<div className="library-empty">The precision editor requires WebGL.</div>}
      >
        <Scene {...props} />
      </Canvas>
    </div>
  );
}
