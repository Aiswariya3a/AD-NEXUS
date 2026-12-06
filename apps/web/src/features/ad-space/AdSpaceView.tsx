"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion, useWebGL } from "@/lib/browser";
import type { SceneModel } from "./geometry/build";
import { loadAdSpace } from "./geometry/load";
import type { AdSpaceGeometry } from "./geometry/types";
import type { CameraCommand } from "./scene/AdSpaceScene";
import { loadSpaceContent } from "./content/load";
import { EMPTY_CONTENT, type LayerId, type SpaceContent } from "./content/types";
import Icon from "./ControlIcon";
import RoomPanel from "./RoomPanel";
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
  const [content, setContent] = useState<SpaceContent>(EMPTY_CONTENT);
  const [layers, setLayers] = useState<ReadonlySet<LayerId>>(new Set());

  useEffect(() => {
    let cancelled = false;
    loadSpaceContent().then((c) => !cancelled && setContent(c));
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleLayer = useCallback((id: LayerId) => {
    setLayers((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  // per-room facts for the label badges and the panel
  const roomInfo = useMemo(() => {
    const map = new Map<string, { room: SpaceContent["rooms"][number] | null; people: SpaceContent["people"] }>();
    content.rooms.forEach((r) => map.set(r.id, { room: r, people: [] }));
    content.people.forEach((p) => {
      if (!p.room) return;
      if (!map.has(p.room)) map.set(p.room, { room: null, people: [] });
      map.get(p.room)!.people.push(p);
    });
    return map;
  }, [content]);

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
  const closeRoom = useCallback(() => {
    setSelectedId(null); // the active layers stay on
    issue("overview");
  }, [issue]);
  const reset = useCallback(() => {
    setSelectedId(null);
    setLayers(new Set()); // Reset clears selection, active layers and panels (SPEC 8.5)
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
                <LabelBadges info={roomInfo.get(f.spaceId)} layers={layers} />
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

      {state.kind === "ready" && webgl && (
        <nav className={styles.layers} aria-label="AD Space layers">
          {LAYERS.map((l) => (
            <button
              key={l.id}
              type="button"
              className={layers.has(l.id) ? `${styles.layer} ${styles.layerOn}` : styles.layer}
              aria-pressed={layers.has(l.id)}
              onClick={() => toggleLayer(l.id)}
            >
              <span className={styles.layerRing} aria-hidden="true">
                <Icon name={l.id} />
              </span>
              <span className={styles.layerText}>
                <span className={styles.layerName}>{l.label}</span>
                <span className={styles.layerLegend}>{l.legend}</span>
              </span>
            </button>
          ))}
        </nav>
      )}

      {selected && (
        <RoomPanel
          key={selected.id}
          name={roomInfo.get(selected.id)?.room?.name ?? selected.label}
          areaM2={selected.areaM2 ?? null}
          room={roomInfo.get(selected.id)?.room ?? null}
          people={roomInfo.get(selected.id)?.people ?? []}
          layers={layers}
          onClose={closeRoom}
        />
      )}
    </main>
  );
}

const LAYERS: { id: LayerId; label: string; legend: string }[] = [
  { id: "space", label: "Physical Space", legend: "Room type, purpose, capacity" },
  { id: "people", label: "People", legend: "Faculty who work in each room" },
  { id: "activities", label: "Activities", legend: "What is done in each room" },
];

/** Small facts beside a room's name for each active layer. */
function LabelBadges({
  info,
  layers,
}: {
  info: { room: SpaceContent["rooms"][number] | null; people: SpaceContent["people"] } | undefined;
  layers: ReadonlySet<LayerId>;
}) {
  if (!info || layers.size === 0) return null;
  const badges: string[] = [];
  if (layers.has("space") && info.room?.capacity != null) badges.push(`${info.room.capacity} seats`);
  if (layers.has("people") && info.people.length) badges.push(`${info.people.length} ${info.people.length === 1 ? "person" : "people"}`);
  if (layers.has("activities") && info.room?.activities.length)
    badges.push(`${info.room.activities.length} ${info.room.activities.length === 1 ? "activity" : "activities"}`);
  return (
    <>
      {badges.map((b) => (
        <span key={b} className={styles.badge}>
          {b}
        </span>
      ))}
    </>
  );
}
