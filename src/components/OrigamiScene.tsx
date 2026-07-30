"use client";

import { ContactShadows, Edges, Line, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { LessonShape } from "@/data/lessons";
import {
  type FreeCreasePoint,
  type FreeFoldPoint3D,
  type FreeFoldOperation,
  type FreeFoldRenderedPiece,
  buildFreeCreaseLine,
  buildFreeFoldModel,
  transformFreeFoldPoint,
} from "@/lib/freeFold";

export type OrigamiShape = "paper" | LessonShape;

type SceneProps = {
  shape?: OrigamiShape;
  color?: string;
  progress?: number;
  freeFolds?: FreeFoldOperation[];
  freePreviewFolds?: FreeFoldOperation[];
  freeCreaseDraftStart?: FreeCreasePoint | null;
  freeDrawing?: boolean;
  onFreePaperClick?: (point: FreeCreasePoint) => void;
  paperScale?: [number, number];
  showGrid?: boolean;
  autoRotate?: boolean;
  controls?: boolean;
  className?: string;
};

const CLOSED_FOLD_MIN_ANGLE = 179.5;

function shade(color: string, amount: number) {
  return new THREE.Color(color).offsetHSL(0, 0, amount).getStyle();
}

function PaperTriangle({
  points,
  color,
  edge = "#5d514a",
  focused = false,
}: {
  points: [number, number, number][];
  color: string;
  edge?: string;
  focused?: boolean;
}) {
  const geometry = useMemo(() => {
    const next = new THREE.BufferGeometry();
    next.setAttribute("position", new THREE.Float32BufferAttribute(points.flat(), 3));
    next.computeVertexNormals();
    return next;
  }, [points]);

  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial
        color={focused ? "#d99a95" : color}
        emissive={focused ? "#b21e2b" : "#000000"}
        emissiveIntensity={focused ? 0.2 : 0}
        roughness={0.83}
        metalness={0}
        side={THREE.DoubleSide}
      />
      <lineSegments>
        <edgesGeometry args={[geometry]} />
        <lineBasicMaterial color={focused ? "#8d111d" : edge} transparent opacity={focused ? 1 : 0.34} />
      </lineSegments>
    </mesh>
  );
}

function Crane({ color, partial = false }: { color: string; partial?: boolean }) {
  const light = shade(color, 0.08);
  const dark = shade(color, -0.08);

  return (
    <group rotation={[0, -0.18, 0]} scale={0.9}>
      <mesh position={[0, 0.1, 0]} scale={[1.08, 0.62, 0.76]} rotation={[0.12, 0.05, 0]} castShadow>
        <octahedronGeometry args={[0.72, 0]} />
        <meshStandardMaterial color={color} roughness={0.86} flatShading />
        <Edges color="#554841" transparent opacity={0.3} />
      </mesh>

      <PaperTriangle
        color={light}
        points={[
          [-0.18, 0.42, 0.02],
          [-2.25, 0.42, -0.28],
          [-0.48, 0.18, 1.08],
        ]}
      />
      <PaperTriangle
        color={shade(color, 0.035)}
        points={[
          [0.08, 0.4, 0.02],
          [2.2, 0.52, -0.5],
          [0.48, 0.18, 1.08],
        ]}
      />
      <PaperTriangle
        color={dark}
        points={[
          [-0.28, 0.34, 0],
          [-1.9, 0.23, -1.02],
          [-0.05, -0.04, -0.55],
        ]}
      />

      {!partial && (
        <>
          <group position={[0.48, 0.44, -0.25]} rotation={[0, 0, -0.67]}>
            <mesh position={[0, 0.82, 0]} castShadow>
              <coneGeometry args={[0.17, 1.8, 3]} />
              <meshStandardMaterial color={light} roughness={0.84} flatShading />
              <Edges color="#554841" transparent opacity={0.3} />
            </mesh>
            <mesh position={[0.03, 1.75, 0]} rotation={[0, 0, 0.24]} castShadow>
              <tetrahedronGeometry args={[0.25, 0]} />
              <meshStandardMaterial color={dark} roughness={0.84} flatShading />
              <Edges color="#554841" transparent opacity={0.3} />
            </mesh>
            <mesh position={[0.12, 1.95, 0]} rotation={[0, 0, -1.25]} castShadow>
              <coneGeometry args={[0.09, 0.52, 3]} />
              <meshStandardMaterial color={dark} roughness={0.84} flatShading />
            </mesh>
          </group>
          <mesh position={[-0.63, 0.14, -0.68]} rotation={[-0.12, 0, 0.88]} castShadow>
            <coneGeometry args={[0.24, 1.7, 3]} />
            <meshStandardMaterial color={dark} roughness={0.84} flatShading />
            <Edges color="#554841" transparent opacity={0.3} />
          </mesh>
        </>
      )}
    </group>
  );
}

function Butterfly({ color }: { color: string }) {
  const light = shade(color, 0.1);
  return (
    <group rotation={[0.1, -0.15, 0]}>
      <PaperTriangle color={light} points={[[0, 0.15, 0], [-2.25, 0.78, -0.55], [-1.34, 0, 1.2]]} />
      <PaperTriangle color={color} points={[[0, 0.15, 0], [-1.34, 0, 1.2], [-1.73, -0.08, -0.63]]} />
      <PaperTriangle color={shade(color, 0.04)} points={[[0, 0.15, 0], [2.25, 0.78, -0.55], [1.34, 0, 1.2]]} />
      <PaperTriangle color={shade(color, -0.06)} points={[[0, 0.15, 0], [1.34, 0, 1.2], [1.73, -0.08, -0.63]]} />
      <mesh position={[0, 0.2, 0.08]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <coneGeometry args={[0.13, 1.65, 5]} />
        <meshStandardMaterial color={shade(color, -0.2)} roughness={0.82} />
      </mesh>
    </group>
  );
}

function Fox({ color }: { color: string }) {
  return (
    <group rotation={[0, 0.08, 0]}>
      <mesh position={[0, 0.18, 0]} scale={[1.15, 1.32, 0.84]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color={color} roughness={0.86} flatShading />
        <Edges color="#5a4438" transparent opacity={0.34} />
      </mesh>
      <PaperTriangle color={shade(color, -0.05)} points={[[-0.72, 0.75, 0], [-1.18, 2.05, -0.1], [-0.05, 1.02, 0.04]]} />
      <PaperTriangle color={shade(color, 0.03)} points={[[0.72, 0.75, 0], [1.18, 2.05, -0.1], [0.05, 1.02, 0.04]]} />
      <mesh position={[0, -0.72, 0.73]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.12, 0.34, 3]} />
        <meshStandardMaterial color="#28201d" />
      </mesh>
    </group>
  );
}

function Rabbit({ color }: { color: string }) {
  return (
    <group position={[0, -0.15, 0]}>
      <mesh position={[0, 0.15, 0]} scale={[1.05, 1.1, 0.82]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <octahedronGeometry args={[0.92, 0]} />
        <meshStandardMaterial color={color} roughness={0.88} flatShading />
        <Edges color="#5f4d4a" transparent opacity={0.3} />
      </mesh>
      <PaperTriangle color={shade(color, 0.04)} points={[[-0.52, 0.7, 0], [-0.78, 2.55, -0.12], [-0.06, 0.88, 0.08]]} />
      <PaperTriangle color={shade(color, -0.02)} points={[[0.52, 0.7, 0], [0.78, 2.55, -0.12], [0.06, 0.88, 0.08]]} />
      <mesh position={[0, -0.42, 0.78]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.1, 0.3, 3]} />
        <meshStandardMaterial color="#6b4d4f" />
      </mesh>
    </group>
  );
}

function Elephant({ color }: { color: string }) {
  return (
    <group position={[0, -0.15, 0]} scale={0.9}>
      <mesh position={[0, -0.25, -0.15]} scale={[1.4, 0.95, 1.05]} castShadow>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color={color} roughness={0.9} flatShading />
        <Edges color="#48525a" transparent opacity={0.28} />
      </mesh>
      <mesh position={[0, 0.52, 0.75]} scale={[0.82, 0.78, 0.72]} castShadow>
        <octahedronGeometry args={[0.95, 0]} />
        <meshStandardMaterial color={shade(color, 0.03)} roughness={0.9} flatShading />
        <Edges color="#48525a" transparent opacity={0.28} />
      </mesh>
      <PaperTriangle color={shade(color, 0.08)} points={[[-0.32, 0.8, 0.55], [-1.62, 1.3, 0.28], [-0.85, -0.1, 0.68]]} />
      <PaperTriangle color={shade(color, 0.01)} points={[[0.32, 0.8, 0.55], [1.62, 1.3, 0.28], [0.85, -0.1, 0.68]]} />
      <mesh position={[0, -0.22, 1.2]} rotation={[0.1, 0, Math.PI]} castShadow>
        <coneGeometry args={[0.19, 1.65, 4]} />
        <meshStandardMaterial color={shade(color, -0.02)} roughness={0.9} flatShading />
        <Edges color="#48525a" transparent opacity={0.28} />
      </mesh>
    </group>
  );
}

function Frog({ color }: { color: string }) {
  return (
    <group position={[0, -0.4, 0]}>
      <mesh scale={[1.45, 0.48, 1.12]} castShadow>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color={color} roughness={0.9} flatShading />
        <Edges color="#435538" transparent opacity={0.32} />
      </mesh>
      <PaperTriangle color={shade(color, -0.04)} points={[[-0.75, 0, 0], [-2.15, -0.2, 1.15], [-0.9, 0.02, 0.95]]} />
      <PaperTriangle color={shade(color, -0.04)} points={[[0.75, 0, 0], [2.15, -0.2, 1.15], [0.9, 0.02, 0.95]]} />
      <PaperTriangle color={shade(color, 0.05)} points={[[-0.85, 0.08, -0.3], [-1.75, 0.05, -1.28], [-0.18, 0.05, -0.85]]} />
      <PaperTriangle color={shade(color, 0.05)} points={[[0.85, 0.08, -0.3], [1.75, 0.05, -1.28], [0.18, 0.05, -0.85]]} />
    </group>
  );
}

function Star({ color }: { color: string }) {
  return (
    <group position={[0, -0.15, 0]}>
      {[0, 1, 2, 3, 4].map((index) => {
        const angle = (index / 5) * Math.PI * 2;
        return (
          <mesh
            key={index}
            position={[Math.sin(angle) * 0.82, 0, Math.cos(angle) * 0.82]}
            rotation={[0, angle, 0]}
            scale={[0.48, 0.14, 1.45]}
            castShadow
          >
            <octahedronGeometry args={[0.9, 0]} />
            <meshStandardMaterial color={index % 2 ? color : shade(color, 0.07)} roughness={0.86} flatShading />
            <Edges color="#6e571f" transparent opacity={0.28} />
          </mesh>
        );
      })}
    </group>
  );
}

function Heart({ color }: { color: string }) {
  return (
    <group position={[0, -0.25, 0]} rotation={[0.08, 0, 0]}>
      <mesh position={[-0.55, 0.48, 0]} scale={[0.9, 0.82, 0.45]} rotation={[0, 0, -0.35]} castShadow>
        <octahedronGeometry args={[0.9, 0]} />
        <meshStandardMaterial color={shade(color, 0.05)} roughness={0.88} flatShading />
        <Edges color="#73333a" transparent opacity={0.26} />
      </mesh>
      <mesh position={[0.55, 0.48, 0]} scale={[0.9, 0.82, 0.45]} rotation={[0, 0, 0.35]} castShadow>
        <octahedronGeometry args={[0.9, 0]} />
        <meshStandardMaterial color={color} roughness={0.88} flatShading />
        <Edges color="#73333a" transparent opacity={0.26} />
      </mesh>
      <PaperTriangle color={shade(color, -0.02)} points={[[-1.2, 0.45, 0], [1.2, 0.45, 0], [0, -1.75, 0]]} />
    </group>
  );
}

function Penguin({ color }: { color: string }) {
  return (
    <group position={[0, -0.2, 0]}>
      <mesh scale={[0.9, 1.45, 0.72]} castShadow>
        <octahedronGeometry args={[1.05, 0]} />
        <meshStandardMaterial color={color} roughness={0.88} flatShading />
        <Edges color="#273038" transparent opacity={0.34} />
      </mesh>
      <PaperTriangle color="#eee7d9" points={[[-0.55, 0.68, 0.63], [0.55, 0.68, 0.63], [0, -1.12, 0.72]]} edge="#8b8379" />
      <PaperTriangle color={shade(color, -0.03)} points={[[-0.62, 0.48, 0], [-1.7, -0.35, -0.15], [-0.55, -0.45, 0.05]]} />
      <PaperTriangle color={shade(color, -0.03)} points={[[0.62, 0.48, 0], [1.7, -0.35, -0.15], [0.55, -0.45, 0.05]]} />
      <mesh position={[0, 0.82, 0.88]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.15, 0.52, 3]} />
        <meshStandardMaterial color="#b88624" roughness={0.85} />
      </mesh>
    </group>
  );
}

function Lotus({ color }: { color: string }) {
  return (
    <group position={[0, -0.25, 0]}>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((index) => {
        const angle = (index / 8) * Math.PI * 2;
        return (
          <mesh
            key={index}
            position={[Math.cos(angle) * 0.75, 0.15, Math.sin(angle) * 0.75]}
            rotation={[Math.PI / 2 + 0.42, 0, -angle]}
            scale={[0.74, 1.35, 0.34]}
            castShadow
          >
            <octahedronGeometry args={[0.72, 0]} />
            <meshStandardMaterial color={index % 2 ? color : shade(color, 0.08)} roughness={0.9} flatShading />
            <Edges color="#6b4b4c" transparent opacity={0.24} />
          </mesh>
        );
      })}
      <mesh position={[0, 0.45, 0]} scale={[0.8, 0.55, 0.8]} castShadow>
        <octahedronGeometry args={[0.75, 0]} />
        <meshStandardMaterial color={shade(color, 0.13)} roughness={0.9} flatShading />
      </mesh>
    </group>
  );
}

function Boat({ color }: { color: string }) {
  return (
    <group position={[0, -0.25, 0]}>
      <PaperTriangle color={color} points={[[-2, 0, 0.8], [2, 0, 0.8], [1.35, -0.6, -0.8]]} />
      <PaperTriangle color={shade(color, -0.05)} points={[[-2, 0, 0.8], [-1.35, -0.6, -0.8], [1.35, -0.6, -0.8]]} />
      <PaperTriangle color={shade(color, 0.1)} points={[[-2, 0, 0.8], [-1.35, -0.6, -0.8], [0, 0.4, 0]]} />
      <PaperTriangle color={shade(color, 0.04)} points={[[2, 0, 0.8], [1.35, -0.6, -0.8], [0, 0.4, 0]]} />
    </group>
  );
}

function Dragon({ color }: { color: string }) {
  return (
    <group scale={0.78} rotation={[0, -0.25, 0]}>
      <Crane color={color} />
      <PaperTriangle color={shade(color, -0.04)} points={[[0.2, 0.55, 0], [-1.95, 1.25, -0.5], [-0.8, 0.5, 1.35]]} />
      <PaperTriangle color={shade(color, 0.03)} points={[[0.25, 0.55, 0], [1.95, 1.35, -0.45], [0.8, 0.5, 1.35]]} />
      <mesh position={[-0.8, 0.16, -1.18]} rotation={[0.15, 0, 1.05]} castShadow>
        <coneGeometry args={[0.23, 2.9, 3]} />
        <meshStandardMaterial color={color} roughness={0.85} flatShading />
        <Edges color="#2a2825" transparent opacity={0.4} />
      </mesh>
    </group>
  );
}

function FoldSurface({
  pieces,
  color,
  edgeColor,
  focused = false,
  onPaperClick,
}: {
  pieces: FreeFoldRenderedPiece[];
  color: string;
  edgeColor: string;
  focused?: boolean;
  onPaperClick?: (point: FreeCreasePoint) => void;
}) {
  const geometry = useMemo(() => {
    const next = new THREE.BufferGeometry();
    const positions: number[] = [];
    const materialCoordinates: number[] = [];
    const indices: number[] = [];

    pieces.forEach((piece) => {
      const offset = positions.length / 3;
      piece.points.forEach((point, index) => {
        positions.push(...point);
        materialCoordinates.push(
          (piece.materialPoints[index][0] + 2) / 4,
          (piece.materialPoints[index][1] + 2) / 4,
        );
      });
      for (let index = 1; index < piece.points.length - 1; index += 1) {
        indices.push(offset, offset + index, offset + index + 1);
      }
    });

    next.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    next.setAttribute("uv", new THREE.Float32BufferAttribute(materialCoordinates, 2));
    next.setIndex(indices);
    next.computeVertexNormals();
    return next;
  }, [pieces]);

  return (
    <mesh
      geometry={geometry}
      receiveShadow
      castShadow
      onClick={onPaperClick ? (event) => {
        event.stopPropagation();
        if (!event.uv) return;
        onPaperClick([
          THREE.MathUtils.clamp(event.uv.x * 4 - 2, -2, 2),
          THREE.MathUtils.clamp(event.uv.y * 4 - 2, -2, 2),
        ]);
      } : undefined}
    >
      <meshStandardMaterial
        color={focused ? "#d99a95" : color}
        emissive={focused ? "#b21e2b" : "#000000"}
        emissiveIntensity={focused ? 0.22 : 0}
        roughness={0.9}
        side={THREE.DoubleSide}
        transparent={!focused}
        opacity={focused ? 1 : 0.78}
      />
      <Edges color={focused ? "#8d111d" : edgeColor} transparent opacity={focused ? 1 : 0.24} />
    </mesh>
  );
}

function ClosedFoldCreaseShadow({ points }: { points: FreeFoldPoint3D[] }) {
  const raisedPoints = points.map((point): FreeFoldPoint3D => [point[0], point[1] + 0.024, point[2]]);
  return (
    <group renderOrder={4}>
      <Line
        points={raisedPoints}
        color="#211a18"
        lineWidth={10}
        transparent
        opacity={0.07}
        depthWrite={false}
      />
      <Line
        points={raisedPoints}
        color="#2e2522"
        lineWidth={5}
        transparent
        opacity={0.16}
        depthWrite={false}
      />
      <Line
        points={raisedPoints}
        color="#372c28"
        lineWidth={1.5}
        transparent
        opacity={0.68}
        depthWrite={false}
      />
    </group>
  );
}

function FreePaper({
  color,
  committedFolds,
  previewFolds,
  creaseDraftStart,
  drawing,
  onPaperClick,
}: {
  color: string;
  committedFolds: FreeFoldOperation[];
  previewFolds: FreeFoldOperation[];
  creaseDraftStart: FreeCreasePoint | null;
  drawing: boolean;
  onPaperClick: (point: FreeCreasePoint) => void;
}) {
  const pieces = useMemo(
    () => buildFreeFoldModel(committedFolds, previewFolds),
    [committedFolds, previewFolds],
  );
  const stationaryPieces = pieces.filter((piece) => !piece.previewMoving);
  const movingPieces = pieces.filter((piece) => piece.previewMoving);
  const creaseLines = useMemo(
    () => previewFolds.map((fold, index) => ({
      fold,
      points: buildFreeCreaseLine(fold.crease, [...committedFolds, ...previewFolds.slice(0, index)]),
    })),
    [committedFolds, previewFolds],
  );
  const closedCreaseLines = useMemo(() => {
    const allFolds = [...committedFolds, ...previewFolds];
    return allFolds
      .filter((fold) => fold.angle >= CLOSED_FOLD_MIN_ANGLE)
      .map((fold) => ({
        fold,
        points: buildFreeCreaseLine(fold.crease, allFolds),
      }));
  }, [committedFolds, previewFolds]);
  const draftPosition = useMemo(
    () => creaseDraftStart ? transformFreeFoldPoint(creaseDraftStart, committedFolds) : null,
    [committedFolds, creaseDraftStart],
  );
  const edgeColor = shade(color, -0.25);
  const clickHandler = drawing ? onPaperClick : undefined;

  return (
    <group>
      <FoldSurface pieces={stationaryPieces} color={shade(color, -0.04)} edgeColor={edgeColor} onPaperClick={clickHandler} />
      {movingPieces.length > 0 && (
        <FoldSurface pieces={movingPieces} color={color} edgeColor={edgeColor} focused onPaperClick={clickHandler} />
      )}
      {closedCreaseLines.map(({ fold, points }) => points.length >= 2 && (
        <ClosedFoldCreaseShadow key={`${fold.id}-closed-shadow`} points={points} />
      ))}
      {creaseLines.map(({ fold, points }) => points.length >= 2 && (
        <group key={fold.id}>
          {fold.angle < CLOSED_FOLD_MIN_ANGLE && (
            <Line
              points={points.map((point) => [point[0], point[1] + 0.018, point[2]])}
              color={fold.direction === "valley" ? "#485788" : "#b21e2b"}
              lineWidth={1.8}
              dashed
              dashSize={0.14}
              gapSize={0.1}
            />
          )}
          {[points[0], points.at(-1)!].map((point, index) => (
            <mesh key={`${fold.id}-endpoint-${index}`} position={[point[0], point[1] + 0.035, point[2]]}>
              <sphereGeometry args={[0.052, 16, 16]} />
              <meshStandardMaterial
                color={index === 0 ? "#485788" : "#b21e2b"}
                emissive={index === 0 ? "#485788" : "#b21e2b"}
                emissiveIntensity={0.28}
              />
            </mesh>
          ))}
        </group>
      ))}
      {draftPosition && (
        <mesh position={[draftPosition[0], draftPosition[1] + 0.035, draftPosition[2]]}>
          <sphereGeometry args={[0.075, 18, 18]} />
          <meshStandardMaterial color="#b21e2b" emissive="#b21e2b" emissiveIntensity={0.22} />
        </mesh>
      )}
    </group>
  );
}

function GuidedCrane({ color, progress }: { color: string; progress: number }) {
  if (progress < 0.17) {
    return (
      <group>
        <mesh rotation={[-Math.PI / 2, 0, Math.PI / 4]} receiveShadow castShadow>
          <planeGeometry args={[3.35, 3.35]} />
          <meshStandardMaterial color={shade(color, -0.04)} roughness={0.9} side={THREE.DoubleSide} />
          <Edges color="#61534c" transparent opacity={0.2} />
        </mesh>
        <PaperTriangle
          color={color}
          focused
          points={[[-1.67, 0.025, -1.67], [1.67, 0.025, -1.67], [1.67, 0.025, 1.67]]}
        />
      </group>
    );
  }
  if (progress < 0.34) {
    return <PaperTriangle color={color} focused points={[[-2, 0, -1.2], [2, 0, -1.2], [0, 0.08, 1.6]]} />;
  }
  if (progress < 0.51) {
    return (
      <group>
        <PaperTriangle color={color} focused points={[[0, 0.08, -2], [-1.6, 0, 0], [0, 0.08, 2]]} />
        <PaperTriangle color={shade(color, -0.04)} points={[[0, 0.08, -2], [1.6, 0, 0], [0, 0.08, 2]]} />
      </group>
    );
  }
  if (progress < 0.68) {
    return (
      <mesh scale={[1.45, 0.35, 1.45]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <octahedronGeometry args={[1.2, 0]} />
        <meshStandardMaterial color="#d99a95" emissive="#b21e2b" emissiveIntensity={0.16} roughness={0.9} flatShading />
        <Edges color="#8d111d" transparent opacity={0.82} />
      </mesh>
    );
  }
  return <Crane color={color} partial={progress < 0.91} />;
}

function EarlyFold({ color, progress }: { color: string; progress: number }) {
  if (progress < 0.2) {
    return (
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 4]} receiveShadow castShadow>
        <planeGeometry args={[3.35, 3.35]} />
        <meshStandardMaterial color={color} roughness={0.9} side={THREE.DoubleSide} />
        <Edges color="#61534c" transparent opacity={0.3} />
      </mesh>
    );
  }
  if (progress < 0.4) {
    return <PaperTriangle color={color} points={[[-2, 0, -1.25], [2, 0, -1.25], [0, 0.08, 1.7]]} />;
  }
  if (progress < 0.6) {
    return (
      <mesh scale={[1.4, 0.28, 1.4]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <octahedronGeometry args={[1.25, 0]} />
        <meshStandardMaterial color={color} roughness={0.9} flatShading />
        <Edges color="#61534c" transparent opacity={0.3} />
      </mesh>
    );
  }
  return null;
}

function ShapeModel({ shape, color, progress }: { shape: OrigamiShape; color: string; progress: number }) {
  if (shape === "crane") return <GuidedCrane color={color} progress={progress} />;
  if (progress < 0.6) return <EarlyFold color={color} progress={progress} />;
  if (shape === "butterfly") return <Butterfly color={color} />;
  if (shape === "fox") return <Fox color={color} />;
  if (shape === "lotus") return <Lotus color={color} />;
  if (shape === "dragon") return <Dragon color={color} />;
  if (shape === "boat") return <Boat color={color} />;
  if (shape === "rabbit") return <Rabbit color={color} />;
  if (shape === "elephant") return <Elephant color={color} />;
  if (shape === "frog") return <Frog color={color} />;
  if (shape === "star") return <Star color={color} />;
  if (shape === "heart") return <Heart color={color} />;
  if (shape === "penguin") return <Penguin color={color} />;
  return null;
}

function ModelTurntable({
  children,
  autoRotate,
}: {
  children: React.ReactNode;
  autoRotate: boolean;
}) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (autoRotate && ref.current) ref.current.rotation.y += delta * 0.18;
  });
  return <group ref={ref}>{children}</group>;
}

function SceneContents({
  shape,
  color,
  progress,
  freeFolds,
  freePreviewFolds,
  freeCreaseDraftStart,
  freeDrawing,
  onFreePaperClick,
  paperScale,
  showGrid,
  autoRotate,
  controls,
}: Required<Omit<SceneProps, "className">>) {
  return (
    <>
      <ambientLight intensity={1.45} />
      <hemisphereLight args={["#fff8e9", "#9e9184", 1.3]} />
      <directionalLight position={[4, 7, 5]} intensity={2.4} castShadow shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[-4, 2, -4]} intensity={0.7} color="#cdd7f1" />

      <ModelTurntable autoRotate={autoRotate && !freeDrawing}>
        <group scale={[paperScale[0], 1, paperScale[1]]}>
          {shape === "paper" ? (
            <FreePaper
              color={color}
              committedFolds={freeFolds}
              previewFolds={freePreviewFolds}
              creaseDraftStart={freeCreaseDraftStart}
              drawing={freeDrawing}
              onPaperClick={onFreePaperClick}
            />
          ) : (
            <ShapeModel shape={shape} color={color} progress={progress} />
          )}
        </group>
      </ModelTurntable>

      {showGrid && <gridHelper args={[12, 12, "#c1b4a6", "#ddd5c9"]} position={[0, -1.55, 0]} />}
      <ContactShadows position={[0, -1.48, 0]} opacity={0.28} scale={9} blur={2.7} far={5.5} />
      {controls && (
        <OrbitControls
          makeDefault
          enabled={!freeDrawing}
          enablePan={false}
          minDistance={3.6}
          maxDistance={9}
          minPolarAngle={0.3}
          maxPolarAngle={Math.PI / 2.05}
          target={[0, 0.15, 0]}
        />
      )}
    </>
  );
}

export function OrigamiScene({
  shape = "crane",
  color = "#f2eee5",
  progress = 1,
  freeFolds = [],
  freePreviewFolds = [{
    id: "preview",
    crease: [[0, -2], [0, 2]],
    side: "A",
    angle: 54,
    direction: "valley",
    label: "Vertical middle",
  }],
  freeCreaseDraftStart = null,
  freeDrawing = false,
  onFreePaperClick = () => {},
  paperScale = [1, 1],
  showGrid = true,
  autoRotate = false,
  controls = true,
  className = "",
}: SceneProps) {
  return (
    <div className={`canvas-shell ${freeDrawing ? "free-draw-canvas" : ""} ${className}`}>
      <Canvas
        camera={{ position: [4.7, 3.2, 5.6], fov: 38 }}
        dpr={[1, 1.7]}
        shadows
        gl={{ antialias: true, alpha: true }}
        fallback={<div className="library-empty">3D preview is not available in this browser.</div>}
      >
        <SceneContents
          shape={shape}
          color={color}
          progress={Math.max(0, Math.min(1, progress))}
          freeFolds={freeFolds}
          freePreviewFolds={freePreviewFolds}
          freeCreaseDraftStart={freeCreaseDraftStart}
          freeDrawing={freeDrawing}
          onFreePaperClick={onFreePaperClick}
          paperScale={paperScale}
          showGrid={showGrid}
          autoRotate={autoRotate}
          controls={controls}
        />
      </Canvas>
    </div>
  );
}
