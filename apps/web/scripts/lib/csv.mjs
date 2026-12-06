// Small RFC 4180 CSV reader for the master's fill-in files (quoted cells, embedded commas and newlines, BOM).
// Returns one object per row, keyed by the lower-cased header.
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  text = text.replace(/^﻿/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) rows.push([...row, cell]);
  const [header, ...body] = rows.filter((r) => r.some((c) => c.trim() !== ""));
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h.trim().toLowerCase(), (r[i] ?? "").trim()])));
}

/** Value of the first column whose header starts with `prefix` (headers carry hints in brackets). */
export const col = (row, prefix) => {
  const key = Object.keys(row).find((k) => k.startsWith(prefix));
  return key ? row[key] : "";
};

/** Anything but an explicit "no" counts as yes. */
export const yes = (v) => !/^no$/i.test((v ?? "").trim());

/** An explicit "yes" only. */
export const isYes = (v) => /^yes$/i.test((v ?? "").trim());

export const slug = (s) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** "REVATHI S" -> "Revathi S"; mixed case is left alone. */
export const titleCase = (s) =>
  s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[^a-z])([a-z])/g, (_, before, c) => before + c.toUpperCase()) : s;

export const list = (s, sep = /[,;]/) =>
  (s ?? "")
    .split(sep)
    .map((x) => x.trim())
    .filter(Boolean);
