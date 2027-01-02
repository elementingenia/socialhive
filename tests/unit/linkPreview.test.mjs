import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { linkKind, isId, listingPreview, documentPreview, eventPreview, spaceBookingPreview, previewHtml } from "../../lib/linkPreview.js"
const nextConfig = createRequire(import.meta.url)("../../next.config.js")

let n = 0
const t = async (name, fn) => { await fn(); n++ }
const now = new Date("2027-01-02T04:00:00Z")
const listing = { title: "Worm farm", type: "free", status: "available", expires_at: "2027-02-01T00:00:00Z", main_photo_url: "https://x/p.webp", seller_name: "Sue Seller", description: "At number 12" }
const event = { title: "Something's Gotta Give", event_date: "2027-01-03", event_time: "18:00:00", location: "Cinema", location_type: "onsite", movie: { poster_url: "https://x/m.jpg" }, image_url: "https://x/e.webp" }

await t("listing: title, price and photo", () => {
  const p = listingPreview(listing, { now })
  assert.equal(p.title, "Worm farm · Free"); assert.equal(p.image, "https://x/p.webp")
  assert.equal(listingPreview({ ...listing, type: "sale", price_dollars: 1200 }, { now }).title, "Worm farm · $1,200")
  assert.equal(listingPreview({ ...listing, type: "sale", price_is_offers: true }, { now }).title, "Worm farm · Offers")
  assert.ok(!/Sue|number 12/.test(JSON.stringify(p)), "never the seller or description")
})
await t("listing: nothing about it once it's gone, hidden, expired or not usable", () => {
  for (const l of [{ ...listing, status: "gone" }, { ...listing, hidden_at: "2027-01-01T00:00:00Z" }, { ...listing, expires_at: "2027-01-01T00:00:00Z" }, null]) {
    const p = listingPreview(l, { now }); assert.ok(!/Worm/.test(p.title)); assert.equal(p.image, null)
  }
  assert.ok(!/Worm/.test(listingPreview(listing, { now, usable: false }).title))
})
await t("document: title only, and only while shown", () => {
  assert.equal(documentPreview({ title: "Minutes 14 December", active: true, file_url: "https://secret" }).title, "Minutes 14 December")
  assert.ok(!/secret/.test(JSON.stringify(documentPreview({ title: "M", active: true, file_url: "https://secret" }))))
  assert.equal(documentPreview({ title: "Hidden thing", active: false }).title, "Document")
  assert.equal(documentPreview(null).title, "Document")
})
await t("event: title, date, place, picture", () => {
  const p = eventPreview(event)
  assert.equal(p.title, "Something's Gotta Give · Sun 3 Jan, 6:00pm · Cinema")
  assert.equal(p.image, "https://x/m.jpg")
  assert.equal(eventPreview({ ...event, movie: null }).image, "https://x/e.webp")
  assert.ok(!eventPreview({ ...event, location: null, event_time: null }).title.endsWith("·"))
  assert.ok(!/Gotta/.test(eventPreview({ ...event, archived: true }).title))
  assert.ok(eventPreview({ ...event, title: "x".repeat(200) }).title.length < 130)
})
await t("private room booking says nothing else", () => assert.deepEqual(Object.values(spaceBookingPreview()).filter(Boolean), ["Space booking", "Element Happenings"]))
await t("link kinds and ids", () => {
  assert.deepEqual(linkKind(new URLSearchParams("listing=a")), { kind: "listing", id: "a" })
  assert.equal(linkKind(new URLSearchParams("q=a")), null)
  assert.ok(isId("b3daedb2-6088-425a-8249-2f10f05d5a9d")); assert.ok(!isId("1,status.eq.gone")); assert.ok(!isId(null))
})
await t("the page can't be broken out of", () => {
  const h = previewHtml({ title: `"><script>alert(1)</script>`, description: "a & b", imageUrl: null, origin: "https://s" })
  assert.ok(!h.includes("<script>")); assert.ok(h.includes("a &amp; b")); assert.ok(!h.includes("og:image"))
})
await t("only chat apps are sent to the preview", async () => {
  const { beforeFiles } = await nextConfig.rewrites()
  for (const r of beforeFiles) {
    const ua = new RegExp(`^${r.has.find(h => h.type === "header").value}$`)
    assert.ok(ua.test("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_11_1) AppleWebKit/601.2.4 (KHTML, like Gecko) Version/9.0.1 Safari/601.2.4 facebookexternalhit/1.1 Facebot Twitterbot/1.0"), "Messages")
    assert.ok(ua.test("WhatsApp/2.23.20.0 A"), "WhatsApp")
    for (const person of [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 [FBAN/FBIOS;FBAV/490.0]",
    ]) assert.ok(!ua.test(person), person)
  }
})
console.log(`linkPreview: ${n} passed`)
