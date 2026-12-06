import Link from "next/link";
import styles from "./BackHome.module.css";

/** The Home control shown in every module: a glowing ring with a back arrow and "Home" under it. */
export default function BackHome() {
  return (
    <Link href="/" className={styles.back} aria-label="Back to the AD NEXUS home screen">
      <span className={styles.backRing} aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
          <path d="M15 5 8 12l7 7" />
        </svg>
      </span>
      <span className={styles.backLabel}>Home</span>
    </Link>
  );
}
