"use client"
// A folder at the bottom of a documents list: New Features and Archived on
// Info › Documents, Archived on Committee › Documents.
export default function DocumentFolderRow({ name, count, note, colour, onOpen }) {
  return (
    <button type="button" onClick={onOpen} style={{
      width: "100%", display: "flex", alignItems: "center", gap: "0.75rem", textAlign: "left",
      background: "var(--surface)", borderRadius: 12, border: "1px dashed var(--border)",
      padding: "0.9rem 1rem", marginTop: "0.4rem", cursor: "pointer", fontFamily: "inherit",
    }}>
      <span style={{ fontSize: "1.5rem", lineHeight: 1 }} aria-hidden>📁</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontWeight: 700, fontSize: "0.95rem", color: "var(--text)" }}>{name}</span>
        <span style={{ display: "block", fontSize: "0.8rem", color: "var(--text-dim)" }}>
          {count} {count === 1 ? "document" : "documents"} — {note}
        </span>
      </span>
      <span style={{ color: colour, fontWeight: 700, fontSize: "1.1rem" }} aria-hidden>›</span>
    </button>
  )
}
