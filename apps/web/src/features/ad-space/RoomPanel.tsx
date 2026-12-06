import type { LayerId, Person, RoomContent } from "./content/types";
import styles from "./RoomPanel.module.css";

interface RoomPanelProps {
  name: string;
  areaM2: number | null;
  room: RoomContent | null;
  people: Person[];
  layers: ReadonlySet<LayerId>;
  onClose: () => void;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => w.length > 1)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

/**
 * The floating panel for the selected room (SPEC 8.4). It shows the sections of the active layers; with no layer
 * active it shows the room's basic facts. Anything not supplied is said plainly, never filled in.
 */
export default function RoomPanel({ name, areaM2, room, people, layers, onClose }: RoomPanelProps) {
  const showSpace = layers.size === 0 || layers.has("space");
  return (
    <aside className={styles.panel} aria-live="polite" aria-label={`${name} details`}>
      <header className={styles.head}>
        <div>
          <h2 className={styles.title}>{name}</h2>
          {room?.type && <p className={styles.type}>{room.type}</p>}
        </div>
        <button type="button" className={styles.close} onClick={onClose} aria-label="Close room details">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </header>

      <div className={styles.body}>
        {showSpace && (
          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>Physical Space</h3>
            {room?.purpose && <p className={styles.text}>{room.purpose}</p>}
            <dl className={styles.facts}>
              {room?.capacity != null && (
                <div>
                  <dt>Capacity</dt>
                  <dd>{room.capacity}</dd>
                </div>
              )}
              {areaM2 != null && (
                <div>
                  <dt>Floor area</dt>
                  <dd>≈ {areaM2} m²</dd>
                </div>
              )}
            </dl>
            {room?.usedBy && <p className={styles.small}>Used by: {room.usedBy}</p>}
            {!room && <p className={styles.empty}>Room details have not been supplied yet.</p>}
          </section>
        )}

        {layers.has("people") && (
          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>People</h3>
            {people.length === 0 && <p className={styles.empty}>No faculty are listed for this room.</p>}
            <ul className={styles.people}>
              {people.map((p) => (
                <li key={p.id} className={styles.person}>
                  {p.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element -- small pre-sized local photos
                    <img className={styles.photo} src={p.photo} alt="" width={72} height={72} loading="lazy" />
                  ) : (
                    <span className={`${styles.photo} ${styles.initials}`} aria-hidden="true">
                      {initials(p.name)}
                    </span>
                  )}
                  <div className={styles.who}>
                    <p className={styles.name}>{p.name}</p>
                    {(p.designation || p.team) && (
                      <p className={styles.small}>{[p.designation, p.team].filter(Boolean).join(" · ")}</p>
                    )}
                    {p.bio && <p className={styles.bio}>{p.bio}</p>}
                    {p.expertise.length > 0 && (
                      <ul className={styles.chips} aria-label="Expertise">
                        {p.expertise.map((e) => (
                          <li key={e}>{e}</li>
                        ))}
                      </ul>
                    )}
                    {p.github && <p className={styles.source}>From GitHub · github.com/{p.github.login}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {layers.has("activities") && (
          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>Activities</h3>
            {(room?.activities.length ?? 0) === 0 && <p className={styles.empty}>No activities are listed for this room.</p>}
            <ul className={styles.activities}>
              {room?.activities.map((a) => (
                <li key={a.title}>
                  <p className={styles.name}>{a.title}</p>
                  {a.description && <p className={styles.text}>{a.description}</p>}
                  {a.when && <p className={styles.small}>{a.when}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </aside>
  );
}
