import type { Metadata } from "next";
import { BAND, CITY, ROUTES, TAGLINE, VARIANTS } from "@/lib/content";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "TANGENTS — four ways",
  description: "Four sites for one band. Pick one.",
};

export default function Chooser() {
  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <h1 className={styles.mark}>{BAND}</h1>
        <div className={styles.sub}>{TAGLINE}</div>
      </header>

      <nav aria-label="Four versions of the site">
        <ul className={styles.list}>
          {ROUTES.map((r, i) => (
            <li key={r.slug} className={styles.item}>
              {/* Plain anchors, not next/link: each world loads its own
                  stylesheet and its own canvases, and a hard navigation keeps
                  them from ever sharing a document. */}
              <a className={styles.link} href={`/${r.slug}`}>
                <span className={styles.n}>{String(i + 1).padStart(2, "0")}</span>
                <span className={styles.name}>{r.name}</span>
                <span className={styles.note}>{r.note}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {/* Colourway trials, kept below the four and set quieter, because they
          are the same page in another palette rather than another world. */}
      {VARIANTS.length > 0 && (
        <nav className={styles.variants} aria-label="Alternate colourways">
          <span className={styles.variantsLabel}>Also</span>
          <ul className={styles.variantList}>
            {VARIANTS.map((v) => (
              <li key={v.slug}>
                <a className={styles.variantLink} href={`/${v.slug}`}>
                  <span className={styles.variantName}>{v.name}</span>
                  <span className={styles.variantNote}>{v.note}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <footer className={styles.foot}>
        <span>{CITY}</span>
        <span>Same band, four times</span>
      </footer>
    </main>
  );
}
