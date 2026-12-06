"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { budgetDpr } from "@/lib/renderBudget";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three/examples/jsm/controls/OrbitControls.js";
import type { FloorPrim, SceneModel } from "../geometry/build";
import { MATERIALS, SCENE_COLOURS } from "../theme";
import { floorGeometry, mergedByMaterial } from "./meshes";
import styles from "../AdSpace.module.css";

/** Start view: isometric, 45° azimuth, 35.26° elevation. */
const ISO_AZIMUTH = Math.PI / 4;
const ISO_ELEVATION = Math.atan(1 / Math.SQRT2);
/**
 * Rotation (user, 2026-12-06): left–right turns freely all the way round; top–bottom is limited from nearly
 * straight down to just above floor level, so the camera never goes under the floor. No panning: the model
 * stays centred and turns about the focus point (the floor centre, or the room a visitor tapped).
 */
const MIN_POLAR = 0.05; // rad from straight down (exactly 0 makes the orbit flip)
const MAX_POLAR = Math.PI / 2 - 0.1; // ≈ 6° above the floor plane
const DRAG_TOLERANCE_PX = 8;
const isoDirection = new THREE.Vector3(
  Math.sin(ISO_AZIMUTH) * Math.cos(ISO_ELEVATION),
  Math.sin(ISO_ELEVATION),
  Math.cos(ISO_AZIMUTH) * Math.cos(ISO_ELEVATION),
);

export interface CameraCommand {
  kind: "overview" | "focus" | "zoomIn" | "zoomOut";
  token: number; // changes on every command, so repeating one still triggers it
}

export interface AdSpaceSceneProps {
  model: SceneModel;
  selectedId: string | null;
  onSelect: (id: string) => void;
  command: CameraCommand;
  lowEffects: boolean;
  reducedMotion: boolean;
  /** Room label elements (plain DOM, owned by the view), positioned here every frame by projecting their 3D point. */
  labelElements: React.RefObject<Map<string, HTMLElement>>;
}

export default function AdSpaceScene(props: AdSpaceSceneProps) {
  const { lowEffects } = props;
  const [dpr] = useState(() => budgetDpr()); // capped render resolution for 4K panels
  return (
    <Canvas
      key={lowEffects ? "low" : "high"} // renderer options apply at creation
      className={styles.canvas}
      orthographic
      dpr={lowEffects ? Math.min(dpr, 0.75) : dpr}
      gl={{ antialias: !lowEffects, powerPreference: "high-performance" }}
      camera={{ position: [40, 40, 40], zoom: 20, near: 0.1, far: 500 }}
    >
      <color attach="background" args={[SCENE_COLOURS.background]} />
      <ambientLight intensity={0.7} />
      <directionalLight position={[18, 40, 26]} intensity={1.1} />
      <SceneContents {...props} />
    </Canvas>
  );
}

function SceneContents({ model, selectedId, onSelect, command, lowEffects, reducedMotion, labelElements }: AdSpaceSceneProps) {
  const merged = useMemo(() => mergedByMaterial(model), [model]);
  useEffect(() => () => merged.forEach((g) => g.dispose()), [merged]);

  const edges = useMemo(() => {
    if (lowEffects) return [];
    return [...merged.entries()]
      .filter(([k]) => MATERIALS[k].edges)
      .map(([k, g]) => ({ key: k, geo: new THREE.EdgesGeometry(g, 25) }));
  }, [merged, lowEffects]);
  useEffect(() => () => edges.forEach((e) => e.geo.dispose()), [edges]);

  return (
    <>
      {model.floors.map((f) => (
        <Floor key={f.spaceId} floor={f} selected={f.spaceId === selectedId} onSelect={onSelect} />
      ))}
      {[...merged.entries()].map(([k, geo]) => {
        const s = MATERIALS[k];
        const transparent = s.opacity < 1;
        return (
          <mesh key={k} geometry={geo} renderOrder={transparent ? 2 : 0}>
            <meshStandardMaterial
              color={s.color}
              transparent={transparent}
              opacity={s.opacity}
              depthWrite={!transparent}
              emissive={s.emissive ?? "#000000"}
              emissiveIntensity={s.emissiveIntensity ?? 0}
              side={transparent ? THREE.DoubleSide : THREE.FrontSide}
              roughness={0.6}
              metalness={0.1}
            />
          </mesh>
        );
      })}
      {edges.map((e) => (
        <lineSegments key={e.key} geometry={e.geo} renderOrder={3}>
          <lineBasicMaterial color={SCENE_COLOURS.edge} transparent opacity={0.35} depthWrite={false} />
        </lineSegments>
      ))}
      <LabelProjector model={model} labelElements={labelElements} />
      <CameraRig model={model} selectedId={selectedId} command={command} reducedMotion={reducedMotion} />
    </>
  );
}

/** Places each room label over its room: projects the label's 3D point to screen pixels every frame. */
function LabelProjector({ model, labelElements }: { model: SceneModel; labelElements: AdSpaceSceneProps["labelElements"] }) {
  const points = useMemo(
    () => model.floors.map((f) => ({ id: f.spaceId, p: new THREE.Vector3(f.labelAt[0], model.ceilingM + 0.3, f.labelAt[1]) })),
    [model],
  );
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    const els = labelElements.current;
    if (!els) return;
    for (const { id, p } of points) {
      const el = els.get(id);
      if (!el) continue;
      v.copy(p).project(camera);
      const x = ((v.x + 1) / 2) * size.width;
      const y = ((1 - v.y) / 2) * size.height;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      el.style.visibility = "visible";
    }
  });
  return null;
}

function Floor({ floor, selected, onSelect }: { floor: FloorPrim; selected: boolean; onSelect: (id: string) => void }) {
  const geo = useMemo(() => floorGeometry(floor.polygon), [floor.polygon]);
  useEffect(() => () => geo.dispose(), [geo]);
  const [hover, setHover] = useState(false);
  const colour = selected
    ? SCENE_COLOURS.floorSelected
    : hover && floor.selectable
      ? SCENE_COLOURS.floorHover
      : floor.kind === "room"
        ? SCENE_COLOURS.floorRoom
        : SCENE_COLOURS.floorCirculation;

  const click = (e: ThreeEvent<MouseEvent>) => {
    if (!floor.selectable || e.delta > DRAG_TOLERANCE_PX) return; // a drag to pan/rotate is not a selection
    e.stopPropagation();
    onSelect(floor.spaceId);
  };
  return (
    <mesh
      geometry={geo}
      onClick={click}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHover(true);
      }}
      onPointerOut={() => setHover(false)}
    >
      <meshStandardMaterial
        color={colour}
        emissive={selected ? SCENE_COLOURS.floorSelected : "#000000"}
        emissiveIntensity={selected ? 0.45 : 0}
        roughness={0.9}
      />
    </mesh>
  );
}

/** Moves the camera for overview, room focus and zoom buttons; instant when reduced motion is on. */
function CameraRig({
  model,
  selectedId,
  command,
  reducedMotion,
}: {
  model: SceneModel;
  selectedId: string | null;
  command: CameraCommand;
  reducedMotion: boolean;
}) {
  // three.js objects are mutated through get()/frame state, not through values held from hooks
  const controlsReady = useThree((s) => s.controls) != null;
  const get = useThree((s) => s.get);
  const size = useThree((s) => s.size);
  const live = () => {
    const s = get();
    return { controls: s.controls as unknown as OrbitControlsImpl | null, camera: s.camera as THREE.OrthographicCamera };
  };
  const goal = useRef<{ target: THREE.Vector3; zoom: number; resetAngle: boolean } | null>(null);

  const b = model.bounds;
  const overviewZoom = useMemo(() => {
    // projected footprint of the floor in the isometric view (approximation of the screen-space extent)
    const w = b.maxX - b.minX;
    const d = b.maxZ - b.minZ;
    const across = (w + d) * Math.cos(Math.PI / 4);
    const tall = (w + d) * Math.sin(Math.PI / 4) * Math.sin(ISO_ELEVATION) + model.ceilingM;
    return Math.min(size.width / (across * 1.08), size.height / (tall * 1.25));
  }, [b, size, model.ceilingM]);

  useEffect(() => {
    const { controls } = live();
    if (!controls) return;
    controls.minZoom = overviewZoom * 0.7;
    controls.maxZoom = overviewZoom * 7;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- live() reads the current store
  }, [controlsReady, overviewZoom]);

  // issue a camera goal for each command
  useEffect(() => {
    const { controls, camera } = live();
    const centre = new THREE.Vector3((b.minX + b.maxX) / 2, 0, (b.minZ + b.maxZ) / 2);
    if (command.kind === "overview") {
      goal.current = { target: centre, zoom: overviewZoom, resetAngle: true };
    } else if (command.kind === "focus") {
      const f = model.floors.find((x) => x.spaceId === selectedId);
      if (!f) return;
      const xs = f.polygon.map((p) => p[0]);
      const zs = f.polygon.map((p) => p[1]);
      const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs), 4);
      const target = new THREE.Vector3((Math.min(...xs) + Math.max(...xs)) / 2, 0, (Math.min(...zs) + Math.max(...zs)) / 2);
      goal.current = { target, zoom: Math.min(size.width, size.height) / (span * 1.6), resetAngle: false };
    } else if (controls) {
      const z = camera.zoom * (command.kind === "zoomIn" ? 1.35 : 1 / 1.35);
      goal.current = {
        target: controls.target.clone(),
        zoom: THREE.MathUtils.clamp(z, controls.minZoom, controls.maxZoom),
        resetAngle: false,
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per command token
  }, [command.token, controlsReady]);

  // a visitor's own drag takes over from any running camera move
  useEffect(() => {
    const { controls } = live();
    if (!controls) return;
    const cancel = () => {
      goal.current = null;
    };
    controls.addEventListener("start", cancel);
    return () => controls.removeEventListener("start", cancel);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- live() reads the current store
  }, [controlsReady]);

  useFrame((state, dt) => {
    const controls = state.controls as unknown as OrbitControlsImpl | null;
    const camera = state.camera as THREE.OrthographicCamera;
    if (!controls) return;
    // the orbit centre always stays on the floor
    const t = controls.target;
    t.set(THREE.MathUtils.clamp(t.x, b.minX, b.maxX), 0, THREE.MathUtils.clamp(t.z, b.minZ, b.maxZ));

    const g = goal.current;
    if (!g) return;
    const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 6);
    const offset = camera.position.clone().sub(t);
    if (g.resetAngle) {
      // turn back to the isometric angle the short way round (rotation is unlimited, so it may be far off)
      const sph = new THREE.Spherical().setFromVector3(offset);
      const dTheta = Math.atan2(Math.sin(ISO_AZIMUTH - sph.theta), Math.cos(ISO_AZIMUTH - sph.theta));
      sph.theta += dTheta * k;
      sph.phi += (Math.PI / 2 - ISO_ELEVATION - sph.phi) * k;
      offset.setFromSpherical(sph);
    }
    t.lerp(g.target, k);
    camera.position.copy(t).add(offset);
    camera.zoom += (g.zoom - camera.zoom) * k;
    camera.updateProjectionMatrix();
    controls.update();
    const angleDone = !g.resetAngle || offset.clone().normalize().distanceTo(isoDirection) < 0.002;
    if (angleDone && t.distanceTo(g.target) < 0.01 && Math.abs(camera.zoom - g.zoom) < 0.01 * g.zoom) goal.current = null;
  });

  return (
    <OrbitControls
      makeDefault
      enableDamping={!reducedMotion}
      minPolarAngle={MIN_POLAR}
      maxPolarAngle={MAX_POLAR}
      enablePan={false}
    />
  );
}
