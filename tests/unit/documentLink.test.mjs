import assert from "node:assert/strict"
import { documentLinkPath, buildDocumentUrl, resolveLinkedDocument } from "../../lib/documentLink.js"
import { visibleDocuments } from "../../lib/newFeatures.js"
import { safeNextPath, loginHref } from "../../lib/safeNext.js"

let n = 0
const t = (name, fn) => { fn(); n++ }
const NF = "nf-id"
const ID = "0b9c1c1e-6a55-4c0e-9b6e-2f0c8a7d1234"
const docs = [
  { id: ID, title: "Minutes", created_at: "2026-11-01", categories: [{ id: "c1", name: "Committee Meetings" }] },
  { id: "d2", title: "Guide", created_at: "2026-12-01", categories: [{ id: NF, name: "New Features" }] },
  { id: "d3", title: "No category", created_at: "2026-10-01", categories: [] },
]

t("path", () => assert.equal(documentLinkPath(ID), `/info/documents?doc=${ID}`))
t("no id, no link", () => { assert.equal(documentLinkPath(null), null); assert.equal(buildDocumentUrl(undefined), null) })
t("full address uses the site it was copied from", () => {
  globalThis.window = { location: { origin: "https://www.elementhappenings.com.au" } }
  assert.equal(buildDocumentUrl(ID), `https://www.elementhappenings.com.au/info/documents?doc=${ID}`)
  delete globalThis.window
})
t("survives sign-in", () => {
  assert.equal(safeNextPath(documentLinkPath(ID)), documentLinkPath(ID))
  assert.equal(new URLSearchParams(loginHref(documentLinkPath(ID)).split("?")[1]).get("next"), documentLinkPath(ID))
})
t("ordinary document lands on All", () => assert.deepEqual(resolveLinkedDocument({ docs, docId: ID, folderId: NF }), { id: ID, filter: "all" }))
t("New Features document opens the folder", () => assert.deepEqual(resolveLinkedDocument({ docs, docId: "d2", folderId: NF }), { id: "d2", filter: NF }))
t("missing, hidden or deleted", () => {
  assert.equal(resolveLinkedDocument({ docs, docId: "gone", folderId: NF }), null)
  assert.equal(resolveLinkedDocument({ docs, docId: null }), null)
  assert.equal(resolveLinkedDocument({ docId: "d2" }), null)
})
t("the landed list always contains the document", () => {
  for (const d of docs) {
    const r = resolveLinkedDocument({ docs, docId: d.id, folderId: NF })
    assert.ok(visibleDocuments({ docs, filter: r.filter, folderId: NF }).some(x => x.id === d.id), d.title)
  }
})
// Archived (migration 151)
const arch = [...docs,
  { id: "a1", title: "Old minutes", created_at: "2025-01-01", archived_at: "2026-12-31T00:00:00Z", categories: [{ id: "c1", name: "Committee Meetings" }] },
  { id: "a2", title: "Old guide", created_at: "2025-02-01", archived_at: "2026-12-31T00:00:00Z", categories: [{ id: NF, name: "New Features" }] },
]
const ids = o => visibleDocuments({ docs: arch, folderId: NF, ...o }).map(d => d.id)
t("archived leaves All, its category and the New Features folder", () => {
  assert.deepEqual(ids({ filter: "all" }), [ID, "d3"])
  assert.deepEqual(ids({ filter: "c1" }), [ID])
  assert.deepEqual(ids({ filter: NF }), ["d2"])
})
t("the Archived folder holds only archived, newest first", () => assert.deepEqual(ids({ filter: "archived" }), ["a2", "a1"]))
t("search still finds archived, narrowed by the pill", () => {
  assert.deepEqual(ids({ filter: "all", query: "minutes" }), [ID, "a1"])
  assert.deepEqual(ids({ filter: "c1", query: "old" }), ["a1"])
  assert.deepEqual(ids({ filter: "archived", query: "minutes" }), ["a1"])
})
t("a link to an archived document opens the Archived folder", () => {
  for (const id of ["a1", "a2"]) assert.deepEqual(resolveLinkedDocument({ docs: arch, docId: id, folderId: NF }), { id, filter: "archived" })
})
t("one letter isn't a search", () => assert.deepEqual(ids({ filter: "all", query: "o" }), [ID, "d3"]))
console.log(`documentLink: ${n} passed`)
