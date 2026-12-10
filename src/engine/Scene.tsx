import {
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  BoxGeometry,
  CanvasTexture,
  SpriteMaterial,
  LOD,
  Group,
  Mesh,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  Vector3,
  type BufferGeometry,
} from "three";
import { parts } from "./parts";
import type { Design } from "../domain/design";
import { type MarketLot } from "../blockchain/types";
export type CameraMode = "Isométrica" | "Aérea" | "Aproximação" | "Caminhar";
export type Quality = "Low" | "Medium" | "High";
export const colors = {
  available: "#91ad83",
  negotiation: "#dab65d",
  sold: "#bd7466",
  owned: "#9a84b9",
  inactive: "#aaa99e",
  selected: "#598cb6",
};
type Vec = [number, number, number];
function Boxes({
  items,
  color,
  shape = "box",
  quality = "Low",
}: {
  items: number[][];
  color: string;
  shape?: "box" | "tree" | "trunk" | "cone";
  quality?: Quality;
}) {
  const ref = useRef<InstancedMesh>(null);
  const geom = useMemo<BufferGeometry>(
    () =>
      shape === "tree"
        ? new IcosahedronGeometry(1, quality === "Low" ? 0 : 1)
        : shape === "cone"
          ? new ConeGeometry(1, 1, 8)
          : shape === "trunk"
            ? new CylinderGeometry(0.85, 1, 1, 7)
            : new BoxGeometry(1, 1, 1),
    [shape, quality],
  );
  const mat = useMemo(
    () =>
      new MeshStandardMaterial({
        color,
        roughness: quality === "High" ? 0.55 : 1,
        flatShading: quality === "Low",
      }),
    [color, quality],
  );
  useEffect(() => () => geom.dispose(), [geom]);
  useEffect(() => () => mat.dispose(), [mat]);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const tmp = new Object3D();
    items.forEach(([x, y, z, w, h, d], i) => {
      tmp.position.set(x, y, z);
      tmp.scale.set(w, h, d);
      tmp.updateMatrix();
      ref.current!.setMatrixAt(i, tmp.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [items]);
  return (
    <instancedMesh
      ref={ref}
      args={[geom, mat, items.length]}
      castShadow
      receiveShadow
    />
  );
}
function Camera({
  mode,
  target,
  house,
  reset,
}: {
  mode: CameraMode;
  target: Vec;
  house: boolean;
  reset: number;
}) {
  const { camera, gl, invalidate } = useThree();
  const orbit = useRef<OrbitControls | null>(null);
  const keys = useRef(new Set<string>());
  const direction = useRef(new Vector3());
  const right = useRef(new Vector3());
  useEffect(() => {
    const c = new OrbitControls(camera, gl.domElement);
    orbit.current = c;
    c.maxPolarAngle = Math.PI * 0.48;
    c.minDistance = house ? 12 : 8;
    c.maxDistance = house ? 100 : 370;
    c.addEventListener("change", () => invalidate());
    return () => {
      c.dispose();
      orbit.current = null;
    };
  }, [camera, gl, house, invalidate]);
  const [tx, ty, tz] = target;
  useEffect(() => {
    const c = orbit.current;
    if (!c) return;
    const close = mode === "Aproximação",
      walk = mode === "Caminhar",
      aerial = mode === "Aérea";
    const center: Vec = close || house ? [tx, ty, tz] : [0, 0, 0],
      s = house ? 1 : 4;
    const offset: Vec = walk
      ? [0, 2.1, 7]
      : aerial
        ? [0, 40 * s, 0.05]
        : close
          ? [21, 19, 25]
          : [28 * s, 23 * s, 35 * s];
    camera.position.set(
      center[0] + offset[0],
      center[1] + offset[1],
      center[2] + offset[2],
    );
    c.target.set(...center);
    c.enabled = !walk;
    c.update();
    invalidate();
  }, [mode, tx, ty, tz, house, reset, camera, invalidate]);
  useEffect(() => {
    if (mode !== "Caminhar") return;
    const canvas = gl.domElement;
    const down = (e: KeyboardEvent) => {
      if (document.pointerLockElement !== canvas) return;
      keys.current.add(e.key.toLowerCase());
      invalidate();
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    const lock = () => {
      void canvas.requestPointerLock?.()?.catch(() => {});
    };
    const move = (e: MouseEvent) => {
      if (document.pointerLockElement !== canvas) return;
      camera.rotation.order = "YXZ";
      camera.rotation.y -= e.movementX * 0.002;
      camera.rotation.x = Math.max(
        -1.3,
        Math.min(1.3, camera.rotation.x - e.movementY * 0.002),
      );
      invalidate();
    };
    const clear = () => keys.current.clear();
    canvas.addEventListener("click", lock);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    document.addEventListener("mousemove", move);
    document.addEventListener("pointerlockchange", clear);
    return () => {
      clear();
      canvas.removeEventListener("click", lock);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      document.removeEventListener("mousemove", move);
      document.removeEventListener("pointerlockchange", clear);
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    };
  }, [mode, camera, gl, invalidate]);
  useFrame((_, dt) => {
    if (mode !== "Caminhar" || !keys.current.size) return;
    const k = keys.current;
    camera.getWorldDirection(direction.current);
    direction.current.y = 0;
    direction.current.normalize();
    right.current.crossVectors(direction.current, camera.up).normalize();
    const forward =
        Number(k.has("w") || k.has("arrowup")) -
        Number(k.has("s") || k.has("arrowdown")),
      side =
        Number(k.has("d") || k.has("arrowright")) -
        Number(k.has("a") || k.has("arrowleft"));
    camera.position
      .addScaledVector(direction.current, forward * Math.min(dt, 0.06) * 17)
      .addScaledVector(right.current, side * Math.min(dt, 0.06) * 17);
    invalidate();
  });
  return null;
}
function LotSign({ label, at }: { label: string; at: Vec }) {
  const material = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 48;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#faf8e9";
    context.fillRect(0, 0, 128, 48);
    context.fillStyle = "#253e36";
    context.textAlign = "center";
    context.font = "bold 31px sans-serif";
    context.fillText(label, 64, 35);
    return new SpriteMaterial({
      map: new CanvasTexture(canvas),
      toneMapped: false,
    });
  }, [label]);
  useEffect(
    () => () => {
      material.map?.dispose();
      material.dispose();
    },
    [material],
  );
  return <sprite position={at} scale={[7.4, 2.8, 1]} material={material} />;
}
/** O quiosque da praça perde os pilares individuais quando ocupa poucos pixels. */
function Pavilion() {
  const item = useMemo(() => {
    const lod = new LOD(),
      near = new Group(),
      far = new Group(),
      shape = new BoxGeometry(1, 1, 1),
      mat = new MeshStandardMaterial({ color: "#a2865f" }),
      roof = new MeshStandardMaterial({ color: "#c5966a" });
    function box(
      g: Group,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      material: MeshStandardMaterial,
    ) {
      const mesh = new Mesh(shape, material);
      mesh.position.set(x, y, z);
      mesh.scale.set(w, h, d);
      g.add(mesh);
    }
    for (const x of [-3, 3])
      for (const z of [-3, 3]) box(near, x, 2, z, 0.4, 4, 0.4, mat);
    box(near, 0, 4, 0, 8, 0.6, 8, roof);
    box(far, 0, 2, 0, 6, 4, 6, roof);
    lod.addLevel(near, 0);
    lod.addLevel(far, 120);
    lod.position.set(-88, 0, 20);
    return {
      lod,
      dispose: () => {
        shape.dispose();
        mat.dispose();
        roof.dispose();
      },
    };
  }, []);
  useEffect(() => () => item.dispose(), [item]);
  return <primitive object={item.lod} />;
}
function Village({
  lots,
  selected,
  select,
  quality,
}: {
  lots: MarketLot[];
  selected: number;
  select: (id: number) => void;
  quality: Quality;
}) {
  const trees = useMemo(
    () =>
      Array.from(
        { length: quality === "Low" ? 44 : quality === "Medium" ? 82 : 130 },
        (_, i) => {
          const edge = i % 4,
            p = -88 + ((i * 17) % 176);
          return [
            edge < 2 ? p : edge === 2 ? -83 : 83,
            edge < 2 ? (edge === 0 ? -96 : 96) : p,
          ];
        },
      ),
    [quality],
  );
  const lamps = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => [
        -77 + i * 12,
        2,
        2.8,
        0.22,
        4,
        0.22,
      ]),
    [],
  );
  return (
    <>
      <Boxes color="#abc1a0" items={[[0, -0.9, 0, 250, 1, 255]]} />
      <Boxes
        color="#737f80"
        items={[
          [0, -0.26, 0, 180, 0.18, 8],
          [0, -0.26, 44, 180, 0.18, 6],
          [0, -0.26, -44, 180, 0.18, 6],
          [0, -0.26, 89, 180, 0.18, 7],
          [0, -0.26, -89, 180, 0.18, 7],
          [-77, -0.26, 0, 8, 0.18, 187],
          [77, -0.26, 0, 8, 0.18, 187],
        ]}
      />
      <Boxes
        color="#e8ddbf"
        items={lots.map((l) => [
          l.x,
          -0.16,
          l.z,
          l.width + 2,
          0.3,
          l.depth + 2,
        ])}
      />
      {lots.map((l) => (
        <mesh
          key={l.id}
          position={[l.x, 0.02, l.z]}
          onClick={(e) => {
            e.stopPropagation();
            select(l.id);
          }}
          receiveShadow
        >
          <boxGeometry args={[l.width, 0.3, l.depth]} />
          <meshStandardMaterial
            color={l.id === selected ? colors.selected : colors[l.status]}
          />
        </mesh>
      ))}
      {lots.map((l) => (
        <LotSign
          key={l.id}
          at={[l.x, 2.4, l.z + l.depth * 0.33]}
          label={
            l.id > 40
              ? String(l.id)
              : l.block + String(l.number).padStart(2, "0")
          }
        />
      ))}
      <Pavilion />
      <Boxes
        color="#795e47"
        shape="trunk"
        items={trees.map(([x, z]) => [x, 1.8, z, 0.45, 3.6, 0.45])}
      />
      <Boxes
        color="#597e56"
        shape="tree"
        quality={quality}
        items={trees.map(([x, z], i) => [
          x,
          4.6,
          z,
          2 + (i % 3) * 0.4,
          2.8,
          2.4,
        ])}
      />
      <Boxes color="#4c5b58" items={lamps} />
      <Boxes
        color="#f1e1b2"
        items={lamps.map(([x, , z]) => [x, 4.16, z, 0.9, 0.4, 0.5])}
      />
      <Boxes
        color="#d8bc96"
        items={[
          [0, 1.7, 95, 12, 3.4, 4],
          [-87, 1.1, 20, 9, 2.2, 9],
          [89, 0.05, -26, 12, 0.3, 18],
        ]}
      />
      <Boxes color="#6fa6a4" items={[[89, 0.3, -26, 9, 0.35, 14]]} />
      <Boxes
        color="#e6ddca"
        items={lots
          .filter((l) => l.id % 6 === 0)
          .map((l) => [l.x, 1.7, l.z, 9, 3.3, 11])}
      />
      <Boxes
        color="#95765a"
        items={lots
          .filter((l) => l.id % 6 === 0)
          .map((l) => [l.x, 3.5, l.z, 10, 0.6, 12])}
      />
    </>
  );
}
function Diagnostic({ report }: { report?: (n: number) => void }) {
  const last = useRef(0);
  useFrame((_, dt) => {
    if (report && performance.now() - last.current > 700 && dt > 0) {
      last.current = performance.now();
      report(Math.round(1 / dt));
    }
  });
  return null;
}
export default function Scene({
  lots = [],
  selected = 0,
  select = () => {},
  design,
  quality = "Low",
  mode = "Isométrica",
  reset = 0,
  onFailure,
  onCanvas,
  report,
}: {
  lots?: MarketLot[];
  selected?: number;
  select?: (id: number) => void;
  design?: Design;
  quality?: Quality;
  mode?: CameraMode;
  reset?: number;
  onFailure: () => void;
  onCanvas?: (c: HTMLCanvasElement) => void;
  report?: (n: number) => void;
}) {
  const [lost, setLost] = useState<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (!lost) return;
    const fn = (e: Event) => {
      e.preventDefault();
      onFailure();
    };
    lost.addEventListener("webglcontextlost", fn);
    return () => lost.removeEventListener("webglcontextlost", fn);
  }, [lost, onFailure]);
  const l = lots.find((l) => l.id === selected);
  const target: Vec = design ? [0, 2, 0] : [l?.x ?? 0, 0, l?.z ?? 0];
  const objects = useMemo(() => (design ? parts(design) : []), [design]);
  return (
    <Canvas
      frameloop="demand"
      shadows={quality !== "Low"}
      dpr={quality === "Low" ? 1 : quality === "Medium" ? [1, 1.4] : [1, 2]}
      camera={{ near: 0.1, far: 800, fov: 44 }}
      gl={{ antialias: quality !== "Low", preserveDrawingBuffer: !!design }}
      onCreated={({ gl }) => {
        setLost(gl.domElement);
        onCanvas?.(gl.domElement);
      }}
    >
      <color attach="background" args={["#e2e9de"]} />
      <ambientLight intensity={1.55} />
      <directionalLight
        position={[35, 65, 32]}
        intensity={2.1}
        castShadow={quality !== "Low"}
        shadow-mapSize-width={quality === "High" ? 2048 : 512}
        shadow-mapSize-height={quality === "High" ? 2048 : 512}
      />
      <Suspense fallback={null}>
        {design ? (
          <>
            <Boxes color="#adc1a0" items={[[0, -0.18, 0, 40, 0.3, 48]]} />
            {objects.map((o) => (
              <mesh
                key={o.id}
                position={o.at}
                rotation={[o.angle ?? 0, 0, 0]}
                castShadow
                receiveShadow
              >
                <boxGeometry args={o.size} />
                <meshStandardMaterial color={o.color} />
              </mesh>
            ))}
          </>
        ) : (
          <Village
            lots={lots}
            selected={selected}
            select={select}
            quality={quality}
          />
        )}
      </Suspense>
      <Camera mode={mode} target={target} house={!!design} reset={reset} />
      <Diagnostic report={report} />
    </Canvas>
  );
}
