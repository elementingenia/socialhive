"use client"
import { useState, useEffect, useMemo } from "react"
import { supabase } from "@/lib/supabase"
import PinButton from "@/components/PinButton"
import DocumentLinkButton from "@/components/DocumentLinkButton"
import { usePins } from "@/lib/usePins"
import DocumentFolderRow from "@/components/DocumentFolderRow"
import { isArchived, ARCHIVED_NAME, ARCHIVED_NOTE } from "@/lib/newFeatures"

const COLOUR = "var(--committee)"

// Same fix, same reason as app/(app)/committee/page.js's post attachments
// (2026-09-15) -- route viewable files through the in-app viewer instead
// of a raw cross-origin link, so an installed-PWA user always has a way
// back. See app/(app)/committee/attachment/page.js for the root cause.
function isViewableAttachment(name) {
  return /\.(pdf|png|jpe?g|gif|webp)$/i.test(name || "")
}
function attachmentHref(url, name) {
  if (!isViewableAttachment(name)) return url
  return `/committee/attachment?url=${encodeURIComponent(url)}&name=${encodeURIComponent(name || "Document")}`
}

function fmt(iso) {
  return new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })
}

function FileTypeBadge({ fileName }) {
  const ext = fileName?.split(".").pop()?.toUpperCase() || "FILE"
  const colours = {
    PDF: { bg: "#fee2e2", color: "#991b1b" },
    DOC: { bg: "#dbeafe", color: "#1e40af" }, DOCX: { bg: "#dbeafe", color: "#1e40af" },
    PNG: { bg: "#dcfce7", color: "#166534" }, JPG: { bg: "#dcfce7", color: "#166534" }, JPEG: { bg: "#dcfce7", color: "#166534" },
  }
  const c = colours[ext] || { bg: "var(--surface2)", color: "var(--text-dim)" }
  return <span style={{ ...c, borderRadius: 6, padding: "0.15rem 0.5rem", fontSize: "0.7rem", fontWeight: 700, letterSpacing: "0.04em" }}>{ext}</span>
}

// Committee > Documents — a dedicated, searchable/filterable tab for
// documents that came out of a Committee Update (Iain, 2026-09-08),
// replacing the old inline "Committee Meeting Minutes" block that used to
// sit at the bottom of Committee Home (that block only ever looked at one
// fixed category; this replaces it with the general case -- any category,
// searchable, filterable -- see 101_committee_documents.sql).
//
// Scope of what shows here, and why it's slightly wider than Iain's own
// wording ("all documents added to updates where a category was
// nominated"): a document only gets `source_committee_post_id` set going
// forward, from this point on -- but "Committee Meetings" documents
// already uploaded directly on the Documents screen (the OLD route into
// this same category, still open to Committee Owners) would otherwise
// silently vanish from this list the day this ships. Included both:
//   - source_committee_post_id IS NOT NULL (the new "also file this" flow)
//   - OR category = "Committee Meetings" (today's existing documents, plus
//     anything still uploaded the old way on the Documents screen)
// Flagged for Iain: if he'd rather this be ONLY documents that came
// through a Committee post (nothing else, even if categorised the same
// way), that's a one-line change -- say the word.
function categoryNames(doc) {
  return (doc.links || []).map(l => l.category?.name).filter(Boolean).sort((a, b) => a.localeCompare(b)).join(", ")
}

export default function CommitteeDocumentsPage() {
  const [docs, setDocs] = useState(null)
  // My Stuff (migration 136): the 📌 Pin on each document.
  const { isPinned, toggle: togglePin } = usePins()
  const [search, setSearch] = useState("")
  // Archived folder (migration 151). Admins archive on Info › Documents.
  const [inArchive, setInArchive] = useState(false)

  useEffect(() => {
    (async () => {
      const { data: meetingsCat } = await supabase
        .from("document_categories").select("id").eq("name", "Committee Meetings").maybeSingle()

      // Categories come from document_category_links since migration 115 (a
      // document can be in several) -- a document shows here if Committee
      // Meetings is ANY of its categories, not just its first.
      let meetingDocIds = []
      if (meetingsCat?.id) {
        const { data: links } = await supabase
          .from("document_category_links").select("document_id").eq("category_id", meetingsCat.id)
        meetingDocIds = (links || []).map(l => l.document_id)
      }

      const cols = "id, title, file_url, file_name, created_at, links:document_category_links(category:document_categories(name))"
      const run = select => {
        const query = supabase.from("documents").select(select)
          .eq("active", true).order("created_at", { ascending: false })
        return meetingDocIds.length
          ? query.or(`source_committee_post_id.not.is.null,id.in.(${meetingDocIds.join(",")})`)
          : query.not("source_committee_post_id", "is", null)
      }

      let { data, error } = await run(cols + ", archived_at")
      if (error) ({ data, error } = await run(cols)) // before migration 151
      setDocs(error ? [] : (data || []))
    })()
  }, [])

  const filtered = useMemo(() => {
    if (!docs) return []
    const q = search.trim().toLowerCase()
    return docs.filter(d => {
      if (inArchive && !isArchived(d)) return false
      // A search covers archived ones too (labelled); browsing doesn't.
      return q ? d.title.toLowerCase().includes(q) : inArchive || !isArchived(d)
    })
  }, [docs, search, inArchive])
  const archivedCount = (docs || []).filter(isArchived).length
  const showArchivedRow = !inArchive && !search.trim() && archivedCount > 0

  return (
    <div style={{ padding: "1.25rem 1rem 6rem" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 14 }}>
        {inArchive && (
          <button type="button" onClick={() => { setInArchive(false); setSearch("") }} style={{
            alignSelf: "flex-start", padding: "0.5rem 0.9rem", borderRadius: 10, border: "1px solid var(--border)",
            background: "var(--surface)", color: "var(--text)", fontWeight: 700, fontSize: "0.85rem",
            cursor: "pointer", fontFamily: "inherit",
          }}>‹ Back to all documents</button>
        )}
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder={inArchive ? "Search archived documents…" : "Search by document name…"}
          style={{
            padding: "0.6rem 0.8rem", borderRadius: 10, border: "1px solid var(--border)",
            fontSize: "0.9rem", fontFamily: "inherit", background: "var(--surface)", color: "var(--text)",
          }} />
      </div>

      {docs === null ? (
        <div style={{ color: "var(--text-dim)" }}>Loading…</div>
      ) : filtered.length === 0 && !showArchivedRow ? (
        <div style={{ textAlign: "center", padding: "2rem 1rem", color: "var(--text-dim)", fontSize: "0.9rem" }}>
          {docs.length === 0 ? "No Committee documents yet" : "No documents match your search"}
        </div>
      ) : (
        filtered.map(d => (
          <div key={d.id} style={{
            display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: "0.5rem", background: "var(--surface)", border: "1px solid var(--border)",
            borderLeft: `4px solid ${COLOUR}`, borderRadius: 10, padding: "0.75rem 0.9rem", marginBottom: 8,
          }}>
          <a href={attachmentHref(d.file_url, d.file_name)}
            {...(isViewableAttachment(d.file_name) ? {} : { target: "_blank", rel: "noreferrer" })} style={{
            display: "block", flex: "1 1 9rem", minWidth: 0, textDecoration: "none",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
              <FileTypeBadge fileName={d.file_name} />
              <span style={{ fontWeight: 700, fontSize: "0.9rem", color: "var(--text)" }}>{d.title}</span>
            </div>
            <div style={{ marginTop: 4, fontSize: "0.75rem", color: "var(--text-dim)" }}>
              {categoryNames(d) ? `${categoryNames(d)} · ` : ""}{fmt(d.created_at)}{isArchived(d) && !inArchive ? ` · ${ARCHIVED_NAME}` : ""}
            </div>
          </a>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem", flexShrink: 0 }}>
            <PinButton pinned={isPinned("document", d.id)} onToggle={() => togglePin("document", d.id)} label={d.title} />
            <DocumentLinkButton doc={d} />
          </div>
          </div>
        ))
      )}
      {showArchivedRow && (
        <DocumentFolderRow name={ARCHIVED_NAME} count={archivedCount} note={ARCHIVED_NOTE}
          colour={COLOUR} onOpen={() => setInArchive(true)} />
      )}
    </div>
  )
}
