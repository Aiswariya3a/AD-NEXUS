"use client";

import { PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { SceneModel } from "../ad-space/geometry/build";
import { floorGeometry, mergedByMaterial } from "../ad-space/scene/meshes";
import { MATERIALS, SCENE_COLOURS } from "../ad-space/theme";
import { MIN_DPR, budgetDpr } from "@/lib/renderBudget";
import { TOKENS } from "@/lib/tokens";

export interface HomeSceneProps {
  model: SceneModel;
  reducedMotion: boolean;
  /** Changes each time the intro should play; null keeps the scene hidden (standby is still up). */
  introToken: number | null;
  /** True while leaving for AD Space: the camera dives into the model. */
  diving: boolean;
}

const FOV = 30;
const FINAL_AZIMUTH = Math.PI / 4;
const FINAL_ELEVATION = 0.56; // ≈ 32°, close to AD Space's isometric angle
const INTRO_S = 1.9;
const TURN_RAD_PER_S = 0.06;

const TARGET = new THREE.Vector3();
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOutBack = (x: number) => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2);
const window01 = (t: number, from: number, to: number) => clamp01((t - from) / (to - from));

/**
 * The homepage stage: the department floor as a hologram on a glowing projector base. On arrival the camera
 * sweeps down while the floor rises into place, a beam lights up and a scan line keeps passing through it.
 * Dust drifts in the air and the view leans a little toward the visitor's touch.
 */
export default function HomeScene(props: HomeSceneProps) {
  // render resolution: capped for 4K panels, then stepped down automatically if frames start dropping
  const [maxDpr] = useState(() => budgetDpr());
  const [dpr, setDpr] = useState(maxDpr);
  return (
    <Canvas
      style={{ position: "absolute", inset: 0 }}
      dpr={dpr}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance", stencil: false }}
      camera={{ fov: FOV, near: 0.5, far: 2000, position: [60, 60, 60] }}
      frameloop={props.introToken === null ? "never" : "always"} // nothing is drawn behind standby
    >
      <PerformanceMonitor
        onDecline={() => setDpr((d) => Math.max(MIN_DPR, +(d * 0.8).toFixed(2)))}
        onIncline={() => setDpr((d) => Math.min(maxDpr, +(d * 1.15).toFixed(2)))}
        flipflops={4}
      />
      <ambientLight intensity={0.7} />
      <directionalLight position={[18, 40, 26]} intensity={1.15} />
      <Stage {...props} />
    </Canvas>
  );
}

// ---------------------------------------------------------------- materials
const additive = {
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
} as const;

function glow(fragment: string, colour: string, extraUniforms: Record<string, THREE.IUniform> = {}) {
  return new THREE.ShaderMaterial({
    ...additive,
    uniforms: { uColour: { value: new THREE.Color(colour) }, uOpacity: { value: 0 }, ...extraUniforms },
    vertexShader: `varying vec2 vUv; varying vec3 vPos;
      void main(){ vUv = uv; vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uColour; uniform float uOpacity; varying vec2 vUv; varying vec3 vPos; ${fragment}`,
  });
}

function ringBand(r0: number, r1: number, arcs: [number, number][]) {
  const parts = arcs.map(([a0, len]) => new THREE.RingGeometry(r0, r1, Math.max(8, Math.round(len * 40)), 1, a0, len));
  const g = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  g.rotateX(-Math.PI / 2);
  return g;
}

function Stage({ model, reducedMotion, introToken, diving }: HomeSceneProps) {
  const b = model.bounds;
  const w = b.maxX - b.minX;
  const d = b.maxZ - b.minZ;
  const diag = Math.hypot(w, d);
  const R = diag / 2;
  const H = model.ceilingM;

  // ---- geometry (built once per model)
  const parts = useMemo(() => {
    const merged = mergedByMaterial(model);
    const floorParts = model.floors.map((f) => {
      const g = floorGeometry(f.polygon);
      const clean = new THREE.BufferGeometry();
      const ni = g.index ? g.toNonIndexed() : g;
      clean.setAttribute("position", ni.getAttribute("position"));
      clean.setAttribute("normal", ni.getAttribute("normal"));
      g.dispose();
      return clean;
    });
    const floors = mergeGeometries(floorParts, false);
    floorParts.forEach((g) => g.dispose());
    const edges = [...merged.entries()]
      .filter(([k]) => MATERIALS[k].edges)
      .map(([k, g]) => ({ key: k, geo: new THREE.EdgesGeometry(g, 25) }));

    const whole: [number, number][] = [[0, Math.PI * 2]];
    const segs = (count: number, fill: number): [number, number][] =>
      Array.from({ length: count }, (_, i) => [(i * Math.PI * 2) / count, ((Math.PI * 2) / count) * fill]);
    const rings = [
      { geo: ringBand(R * 1.06, R * 1.065, whole), speed: 0, colour: TOKENS.accent, opacity: 0.55 },
      { geo: ringBand(R * 1.13, R * 1.17, segs(24, 0.62)), speed: 0.08, colour: TOKENS.accent, opacity: 0.45 },
      { geo: ringBand(R * 1.24, R * 1.245, segs(90, 0.35)), speed: -0.05, colour: TOKENS.cyan, opacity: 0.6 },
      { geo: ringBand(R * 1.34, R * 1.36, [[0.3, 1.1], [3.4, 0.6], [4.6, 0.25]]), speed: 0.12, colour: TOKENS.cyan, opacity: 0.7 },
      { geo: ringBand(R * 1.46, R * 1.462, whole), speed: 0, colour: TOKENS.accent, opacity: 0.3 },
    ];

    // dust drifting upward around the stage
    const DUST = 520;
    const dust = new Float32Array(DUST * 3);
    let seed = 11; // seeded, so the layout is the same on every render
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < DUST; i++) {
      const a = rand() * Math.PI * 2;
      const r = R * (0.2 + rand() * 2.6);
      dust.set([Math.cos(a) * r, rand() * H * 5 - H, Math.sin(a) * r], i * 3);
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dust, 3));
    dustGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R * 4); // positions move in the shader

    return {
      merged,
      floors,
      edges,
      rings,
      dustGeo,
      disc: new THREE.CircleGeometry(R * 1.5, 96).rotateX(-Math.PI / 2),
      grid: new THREE.PlaneGeometry(R * 5.5, R * 5.5).rotateX(-Math.PI / 2), // fades out well inside the screen
      beam: new THREE.CylinderGeometry(R * 1.06, R * 1.0, H * 3.2, 96, 1, true),
      scan: new THREE.PlaneGeometry(w * 1.12, d * 1.12).rotateX(-Math.PI / 2),
    };
  }, [model, R, H, w, d]);

  const mats = useMemo(
    () => ({
      disc: glow(`void main(){ float r = length(vUv - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, r) * 0.32 + smoothstep(0.08, 0.0, abs(r - 0.72)) * 0.18; gl_FragColor = vec4(uColour, a * uOpacity); }`, TOKENS.accentStrong),
      grid: glow(
        `uniform float uCell; void main(){ vec2 g = abs(fract(vPos.xz / uCell - 0.5) - 0.5) / fwidth(vPos.xz / uCell);
          float line = 1.0 - min(min(g.x, g.y), 1.0); float fade = smoothstep(0.5, 0.08, length(vUv - 0.5));
          gl_FragColor = vec4(uColour, line * fade * 0.22 * uOpacity); }`,
        TOKENS.accent,
        { uCell: { value: 2.0 } },
      ),
      beam: glow(`void main(){ float a = pow(1.0 - vUv.y, 2.2) * 0.16; gl_FragColor = vec4(uColour, a * uOpacity); }`, TOKENS.cyan),
      scan: glow(`void main(){ vec2 e = min(vUv, 1.0 - vUv); float edge = smoothstep(0.0, 0.06, min(e.x, e.y)); gl_FragColor = vec4(uColour, 0.13 * edge * uOpacity); }`, TOKENS.cyan),
      // dust rises in the vertex shader: no per-frame CPU work or buffer uploads
      dust: new THREE.ShaderMaterial({
        ...additive,
        uniforms: {
          uTime: { value: 0 },
          uRange: { value: H * 5 },
          uBase: { value: -H },
          uSize: { value: 0.07 },
          uScale: { value: 400 },
          uColour: { value: new THREE.Color(TOKENS.cyan) },
          uOpacity: { value: 0 },
        },
        vertexShader: `uniform float uTime; uniform float uRange; uniform float uBase; uniform float uSize; uniform float uScale;
          void main(){ vec3 p = position; p.y = uBase + mod(p.y - uBase + uTime * 0.18, uRange);
            vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
            gl_PointSize = uSize * uScale / -mv.z; }`,
        fragmentShader: `uniform vec3 uColour; uniform float uOpacity;
          void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
            gl_FragColor = vec4(uColour, smoothstep(0.5, 0.0, d) * uOpacity); }`,
      }),
    }),
    [H],
  );

  useEffect(
    () => () => {
      parts.merged.forEach((g) => g.dispose());
      parts.floors?.dispose();
      parts.edges.forEach((e) => e.geo.dispose());
      parts.rings.forEach((r) => r.geo.dispose());
      [parts.dustGeo, parts.disc, parts.grid, parts.beam, parts.scan].forEach((g) => g.dispose());
      Object.values(mats).forEach((m) => m.dispose());
    },
    [parts, mats],
  );

  // ---- camera framing
  const size = useThree((s) => s.size);
  const get = useThree((s) => s.get);
  const finalDistance = useMemo(() => {
    const t = Math.tan(((FOV / 2) * Math.PI) / 180);
    const aspect = size.width / Math.max(size.height, 1);
    const byWidth = (diag * 1.02) / (0.6 * 2 * t * aspect);
    const byHeight = (diag * Math.sin(FINAL_ELEVATION) + H * 1.4) / (0.58 * 2 * t);
    return Math.max(byWidth, byHeight);
  }, [size, diag, H]);

  // ---- animation state
  const introStart = useRef<number | null>(null);
  const diveStart = useRef<number | null>(null);
  const lean = useRef(new THREE.Vector2());
  useEffect(() => {
    if (introToken === null) return;
    introStart.current = reducedMotion ? -1e9 : performance.now(); // reduced motion: final state at once
    get().invalidate();
  }, [introToken, reducedMotion, get]);
  useEffect(() => {
    diveStart.current = diving ? performance.now() : null;
  }, [diving]);

  const root = useRef<THREE.Group>(null);
  const turn = useRef<THREE.Group>(null);
  const walls = useRef<THREE.Group>(null);
  const floorMat = useRef<THREE.MeshStandardMaterial>(null);
  const edgeMats = useRef<(THREE.LineBasicMaterial | null)[]>([]);
  const ringRefs = useRef<(THREE.Mesh | null)[]>([]);
  const ringGroup = useRef<THREE.Group>(null);
  const scan = useRef<THREE.Mesh>(null);
  const dust = useRef<THREE.Points>(null);
  const disc = useRef<THREE.Mesh>(null);
  const grid = useRef<THREE.Mesh>(null);
  const beam = useRef<THREE.Mesh>(null);

  useFrame((state, dt) => {
    const now = performance.now();
    const started = introStart.current;
    if (root.current) root.current.visible = started !== null;
    if (started === null) return;
    const t = (now - started) / 1000;
    const motion = reducedMotion ? 0 : 1;

    // camera: sweep from high and to the side down to the final angle, then lean toward the touch
    const k = easeInOut(window01(t, 0, INTRO_S));
    lean.current.lerp(state.pointer, motion * Math.min(1, dt * 2.5));
    let az = THREE.MathUtils.lerp(FINAL_AZIMUTH + 1.25, FINAL_AZIMUTH, k) + lean.current.x * 0.1;
    let el = THREE.MathUtils.lerp(1.25, FINAL_ELEVATION, k) + lean.current.y * 0.05;
    let dist = THREE.MathUtils.lerp(finalDistance * 1.7, finalDistance, k);
    if (diveStart.current !== null) {
      const dv = easeInOut(window01((now - diveStart.current) / 1000, 0, 0.45));
      dist *= 1 - 0.55 * dv;
      el -= 0.12 * dv;
      az += 0.15 * dv;
    }
    const target = TARGET.set(0, H * 0.35, 0);
    state.camera.position.set(
      target.x + dist * Math.cos(el) * Math.sin(az),
      target.y + dist * Math.sin(el),
      target.z + dist * Math.cos(el) * Math.cos(az),
    );
    state.camera.lookAt(target);

    // the floor assembles: floor plate, then walls rising, then the holographic edges
    if (floorMat.current) floorMat.current.opacity = window01(t, 0.1, 0.6);
    if (walls.current) walls.current.scale.y = Math.max(0.001, easeOutBack(window01(t, 0.35, 1.35)));
    const edgeK = window01(t, 0.9, 1.7);
    edgeMats.current.forEach((m) => {
      if (m) m.opacity = 0.42 * edgeK;
    });

    // projector base, beam and grid fade and open up
    const baseK = easeInOut(window01(t, 0, 1.1));
    if (ringGroup.current) ringGroup.current.scale.setScalar(0.35 + 0.65 * baseK);
    ringRefs.current.forEach((m, i) => {
      if (!m) return;
      m.rotation.y += dt * motion * parts.rings[i].speed;
      (m.material as THREE.MeshBasicMaterial).opacity = parts.rings[i].opacity * baseK;
    });
    if (disc.current) (disc.current.material as THREE.ShaderMaterial).uniforms.uOpacity.value = baseK;
    if (grid.current) (grid.current.material as THREE.ShaderMaterial).uniforms.uOpacity.value = window01(t, 0.2, 1.4);
    if (beam.current) (beam.current.material as THREE.ShaderMaterial).uniforms.uOpacity.value = window01(t, 0.5, 1.5) * (0.85 + 0.15 * Math.sin(now / 700));

    // scan plane passing up through the model every few seconds
    if (scan.current) {
      const cycle = ((now / 1000) % 4.8) / 4.8;
      scan.current.position.y = -0.1 + cycle * H * 1.45 * motion + (1 - motion) * H * 0.5;
      const fade = Math.sin(Math.PI * cycle);
      (scan.current.material as THREE.ShaderMaterial).uniforms.uOpacity.value = window01(t, 1.4, 2.0) * (motion ? fade : 0.4);
    }

    // slow turn of the model and drifting dust
    if (turn.current) turn.current.rotation.y += dt * motion * TURN_RAD_PER_S;
    if (dust.current) {
      dust.current.rotation.y -= dt * motion * 0.02;
      const u = (dust.current.material as THREE.ShaderMaterial).uniforms;
      u.uTime.value += dt * motion;
      u.uScale.value = state.size.height * state.viewport.dpr * 0.5;
      u.uOpacity.value = 0.75 * window01(t, 0.2, 1.2);
    }
  });

  return (
    <group ref={root} visible={false}>
      <mesh ref={grid} geometry={parts.grid} material={mats.grid} position-y={-0.12} renderOrder={-2} />
      <mesh ref={disc} geometry={parts.disc} material={mats.disc} position-y={-0.08} renderOrder={-1} />
      <group ref={ringGroup} position-y={-0.06}>
        {parts.rings.map((r, i) => (
          <mesh
            key={i}
            geometry={r.geo}
            ref={(m) => {
              ringRefs.current[i] = m;
            }}
          >
            <meshBasicMaterial color={r.colour} {...additive} opacity={0} />
          </mesh>
        ))}
      </group>
      <mesh ref={beam} geometry={parts.beam} material={mats.beam} position-y={H * 1.6} renderOrder={4} />

      <group ref={turn} rotation-y={-0.35}>
        <group position={[-(b.minX + b.maxX) / 2, 0, -(b.minZ + b.maxZ) / 2]}>
          {parts.floors && (
            <mesh geometry={parts.floors}>
              <meshStandardMaterial ref={floorMat} color={SCENE_COLOURS.floorRoom} roughness={0.9} transparent opacity={0} />
            </mesh>
          )}
          <group ref={walls}>
            {[...parts.merged.entries()].map(([k, geo]) => {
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
            {parts.edges.map((e, i) => (
              <lineSegments key={e.key} geometry={e.geo} renderOrder={3}>
                <lineBasicMaterial
                  ref={(m) => {
                    edgeMats.current[i] = m;
                  }}
                  color={SCENE_COLOURS.edge}
                  transparent
                  opacity={0}
                  depthWrite={false}
                />
              </lineSegments>
            ))}
          </group>
        </group>
        <mesh ref={scan} geometry={parts.scan} material={mats.scan} renderOrder={5} />
      </group>

      <points ref={dust} geometry={parts.dustGeo} material={mats.dust} />
    </group>
  );
}
