// Links to a single document (Iain, 2026-12-31): "I need to be able to send
// out a link to a document, that at least lands the user on the documents
// page at the correct place for the document the link was for".
//
// One link per document: /info/documents?doc=<id>. It uses the document's id,
// so it keeps working when the title, description or categories change. A
// signed-out resident signs in first and is brought back to it (the layout's
// `next`, lib/safeNext.js). Pure and unit tested (tests/unit/documentLink.test.mjs).
import { isInFolder, isArchived, ARCHIVED_FILTER } from "./newFeatures.js"

/** Same-site path for a document's link, or null without an id. */
export function documentLinkPath(id) {
  return id ? `/info/documents?doc=${encodeURIComponent(id)}` : null
}

/** The full address to send out. */
export function buildDocumentUrl(id) {
  const path = documentLinkPath(id)
  if (!path) return null
  return typeof window !== "undefined" && window.location?.origin ? `${window.location.origin}${path}` : path
}

/**
 * Where a ?doc= link should land. `docs` is what this person was allowed to
 * load, so a hidden or deleted document simply isn't in it.
 *  - null: no such document for this person -- say so, don't show a bare list.
 *  - { id, filter }: the pill to open. "all" leaves the New Features folder
 *    out of its list, and archived documents out of every list but their own
 *    folder, so a document in either needs that folder opened instead.
 */
export function resolveLinkedDocument({ docs = [], docId, folderId = null }) {
  const doc = docId ? docs.find(d => d.id === docId) : null
  if (!doc) return null
  if (isArchived(doc)) return { id: doc.id, filter: ARCHIVED_FILTER }
  return { id: doc.id, filter: isInFolder(doc, folderId) ? folderId : "all" }
}
