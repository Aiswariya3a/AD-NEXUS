"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion, useWebGL } from "@/lib/browser";
import type { SceneModel } from "./geometry/build";
import { loadAdSpace } from "./geometry/load";
import type { AdSpaceGeometry } from "./geometry/types";
import type { CameraCommand } from "./scene/AdSpaceScene";
import Icon from "./ControlIcon";
import styles from "./AdSpace.module.css";

// three.js reads browser APIs, so the scene is loaded only in the browser, in its own chunk
const AdSpaceScene = dynamic(() => import("./scene/AdSpaceScene"), {
  ssr: false,
  loading: () => <p className={styles.status}>Loading the 3D model…</p>,
});

type LoadState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; geometry: AdSpaceGeometry; model: SceneModel };

export default function AdSpaceView() {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [command, setCommand] = useState<CameraCommand>({ kind: "overview", token: 0 });
  const reducedMotion = useReducedMotion();
  // no visitor toggle (user, 2026-12-06): the low-effects path follows the display's reduced-motion setting
  const lowEffects = reducedMotion;
  const webgl = useWebGL();
  const labelElements = useRef(new Map<string, HTMLElement>());

  useEffect(() => {
    let cancelled = false;
    loadAdSpace()
      .then(({ geometry, model }) => {
        if (!cancelled) setState({ kind: "ready", geometry, model });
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
        <Link href="/" className={styles.back} aria-label="Back to the AD NEXUS home screen">
          <span className={styles.backRing} aria-hidden="true">
            <Icon name="back" />
          </span>
          <span className={styles.backLabel}>Home</span>
        </Link>
        <div className={styles.heading}>
          <h1 className={styles.title}>AD Space</h1>
          {state.kind === "ready" && (
            <p className={styles.note}>
              Working plan at approximate scale (±10%); not a measured survey · geometry {state.geometry.geometryVersion}
            </p>
          )}
        </div>
      </header>

      <nav className={styles.dock} aria-label="AD Space controls">
        <button type="button" className={styles.tool} onClick={reset}>
          <Icon name="reset" />
          <span>Reset view</span>
        </button>
        <span className={styles.divider} aria-hidden="true" />
        <button type="button" className={styles.tool} onClick={() => issue("zoomIn")}>
          <Icon name="zoomIn" />
          <span>Zoom in</span>
        </button>
        <button type="button" className={styles.tool} onClick={() => issue("zoomOut")}>
          <Icon name="zoomOut" />
          <span>Zoom out</span>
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
