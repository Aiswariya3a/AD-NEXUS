import Link from "next/link";
import styles from "./page.module.css";

// Placeholder only: the AD NEXUS homepage (standby, central miniature, module symbols) is not built yet.
export default function Home() {
  return (
    <main className={styles.page}>
      <h1 className={styles.title}>AD NEXUS</h1>
      <p className={styles.note}>Development build. The homepage has not been built yet.</p>
      <Link href="/space" className={styles.link}>
        Open AD Space
      </Link>
    </main>
  );
}
