"use client"
// 🔗 Copy Link for a document (Iain, 2026-12-31). The same button and the same
// "✓ Copied" as events, shaped to match the 📌 Pin it sits under. Shared by
// Info › Documents and Committee › Documents; both copy the same link, which
// lands on Info › Documents (see lib/documentLink.js).
import { CopyLinkButton } from "@/components/EventShareActions"
import { buildDocumentUrl } from "@/lib/documentLink"

export default function DocumentLinkButton({ doc }) {
  return (
    <CopyLinkButton url={buildDocumentUrl(doc.id)} colour="var(--text)" title={`Copy a link to ${doc.title}`}
      style={{ justifyContent: "center", minWidth: "5.6rem", fontSize: "0.7rem", padding: "0.2rem 0.5rem", borderRadius: 6,
        borderColor: "var(--border)", background: "var(--surface)" }} />
  )
}
