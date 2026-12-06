"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { buildScene, type SceneModel } from "./geometry/build";
import type { AdSpaceGeometry } from "./geometry/types";
import { validateGeometry } from "./geometry/validate";
import type { CameraCommand } from "./scene/AdSpaceScene";
import styles from "./AdSpace.module.css";

// three.js reads browser APIs, so the scene is loaded only in the browser, in its own chunk
const AdSpaceScene = dynamic(() => import("./scene/AdSpaceScene"), {
  ssr: false,
  loading: () => <p className={styles.status}>Loading the 3D model…</p>,
});

const GEOMETRY_URL = "/geometry/ad-space.geometry.json";

type LoadState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; geometry: AdSpaceGeometry; model: SceneModel };

function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

const subscribeNever = () => () => {};

export default function AdSpaceView() {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [command, setCommand] = useState<CameraCommand>({ kind: "overview", token: 0 });
  const [lowEffects, setLowEffects] = useState(false);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const webgl = useSyncExternalStore(subscribeNever, hasWebGL, () => true);
  const labelElements = useRef(new Map<string, HTMLElement>());

  useEffect(() => {
    let cancelled = false;
    fetch(GEOMETRY_URL)
      .then((r) => {
        if (!r.ok) throw new Error(`The geometry file could not be loaded (HTTP ${r.status}).`);
        return r.json();
      })
      .then((raw) => {
        const geometry = validateGeometry(raw);
        if (!cancelled) setState({ kind: "ready", geometry, model: buildScene(geometry) });
      })
      .catch((e: unknown) => {
        if (!cancelled) setState({ kind: "error", message: e instanceof Error ? e.message : String(e) });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const issue = useCallback((kind: CameraCommand["kind"]) => setCommand((c) => ({ kind, token: c.token + 1 })), []);
  const select = useCallback(
    (id: string) => {
      setSelectedId(id);
      issue("focus");
    },
    [issue],
  );
  const reset = useCallback(() => {
    setSelectedId(null);
    issue("overview");
  }, [issue]);

  const selected = useMemo(
    () => (state.kind === "ready" ? state.geometry.spaces.find((s) => s.id === selectedId) ?? null : null),
    [state, selectedId],
  );

  return (
    <main className={styles.root}>
      {state.kind === "loading" && <p className={styles.status}>Loading AD Space…</p>}
      {state.kind === "error" && (
        <div className={styles.status} role="alert">
          <p>AD Space is unavailable: {state.message}</p>
        </div>
      )}
      {state.kind === "ready" && !webgl && (
        <div className={styles.status} role="alert">
          <p>This display cannot show the 3D model because WebGL is not available.</p>
        </div>
      )}
      {state.kind === "ready" && webgl && (
        <AdSpaceScene
          model={state.model}
          selectedId={selectedId}
          onSelect={select}
          command={command}
          lowEffects={lowEffects}
          reducedMotion={reducedMotion}
          labelElements={labelElements}
        />
      )}
      {state.kind === "ready" && webgl && (
        <div className={styles.labels}>
          {state.model.floors
            .filter((f) => f.selectable)
            .map((f) => (
              <button
                key={f.spaceId}
                type="button"
                ref={(el) => {
                  if (el) labelElements.current.set(f.spaceId, el);
                  else labelElements.current.delete(f.spaceId);
                }}
                className={f.spaceId === selectedId ? `${styles.roomLabel} ${styles.roomLabelSelected}` : styles.roomLabel}
                onClick={() => select(f.spaceId)}
              >
                {f.label}
              </button>
            ))}
        </div>
      )}

      <header className={styles.header}>
        <h1 className={styles.title}>AD Space</h1>
        {state.kind === "ready" && (
          <p className={styles.note}>
            Working plan at approximate scale (±10%); not a measured survey · geometry {state.geometry.geometryVersion}
          </p>
        )}
      </header>

      <nav className={styles.controls} aria-label="AD Space controls">
        <Link href="/" className={styles.button}>
          Home
        </Link>
        <button type="button" className={styles.button} onClick={reset}>
          Reset
        </button>
        <button type="button" className={styles.button} onClick={() => issue("zoomIn")} aria-label="Zoom in">
          +
        </button>
        <button type="button" className={styles.button} onClick={() => issue("zoomOut")} aria-label="Zoom out">
          −
        </button>
        <button
          type="button"
          className={lowEffects ? `${styles.button} ${styles.buttonActive}` : styles.button}
          aria-pressed={lowEffects}
          onClick={() => setLowEffects((v) => !v)}
        >
          Low effects
        </button>
      </nav>

      {selected && (
        <aside className={styles.panel} aria-live="polite">
          <h2 className={styles.panelTitle}>{selected.label}</h2>
          {selected.areaM2 != null && <p className={styles.panelMeta}>Floor area ≈ {selected.areaM2} m² (approximate)</p>}
          <p className={styles.panelNote}>
            Room type, purpose and capacity will appear here once the room inventory is supplied.
          </p>
        </aside>
      )}
    </main>
  );
}
