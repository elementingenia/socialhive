// What a shared link looks like in a chat (Iain, 2027-01-02): "can the links
// show what the link is for, rather than the Happenings only".
//
// Chat apps fetch a link's page to build its preview, without signing in. So
// EVERYTHING HERE IS VISIBLE OUTSIDE THE APP, to anyone in the chat. Iain's
// choices: a listing's title, price and photo (never the seller or the
// description); a document's title only; an event's title, date, place and
// picture (an event link already opens without signing in). A private room
// booking says "Space booking" and nothing else.
//
// Messages on iPhone shows the title and picture only, never the description,
// so price, date and place belong in the title.
//
// next.config.js sends chat apps' requests for these links to
// app/api/link-preview; everyone else gets the normal page, untouched.
// Pure and unit tested (tests/unit/linkPreview.test.mjs).
import { priceLabel, isListingActive } from "./swap.js"
import { shortDate, fmtTime12 } from "./transport.js"
import { locationDisplay } from "./eventLocation.js"

export const SITE = "Element Happenings"

/** Which kind of link this is, from its own query string. */
export function linkKind(params) {
  for (const kind of ["listing", "doc", "event", "sb"]) {
    const id = params.get(kind)
    if (id) return { kind, id }
  }
  return null
}

/** Database ids only, so nothing else ever reaches a query or the page. */
export const isId = v => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v || "")

const join = parts => parts.map(p => String(p || "").trim()).filter(Boolean).join(" · ")
const clip = (s, max) => {
  const t = String(s || "").replace(/\s+/g, " ").trim()
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t
}

/** `listing` with main_photo_url; `usable` = live, and not a test account's. */
export function listingPreview(listing, { usable = true, now = new Date() } = {}) {
  if (!usable || !isListingActive(listing, now)) {
    return { title: "Swap & Sell listing", description: "This listing is no longer available.", image: null }
  }
  return {
    title: join([clip(listing.title, 90), priceLabel(listing)]),
    description: `Swap & Sell on ${SITE}`,
    image: listing.main_photo_url || null,
  }
}

export function documentPreview(doc) {
  if (!doc?.active) return { title: "Document", description: "This document is no longer available.", image: null }
  return { title: clip(doc.title, 110) || "Document", description: `Document on ${SITE}`, image: null }
}

export function eventImage(event) {
  return event?.movie?.poster_url || event?.image_url || event?.book?.cover_url || null
}

export function eventPreview(event) {
  if (!event || event.archived) return { title: "Event", description: "This event is no longer available.", image: null }
  const when = [shortDate(event.event_date).replace(",", ""), fmtTime12(event.event_time)].filter(Boolean).join(", ")
  return {
    title: join([clip(event.title, 80) || "Event", when, clip(locationDisplay(event), 60)]),
    description: event.club?.name ? `${event.club.name} on ${SITE}` : `Event on ${SITE}`,
    image: eventImage(event),
  }
}

export const spaceBookingPreview = () => ({ title: "Space booking", description: SITE, image: null })

export const genericPreview = () => ({ title: SITE, description: "Community platform for Fullerton Cove residents", image: null })

const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;")

/** The page a chat app reads. Nobody is meant to see it. */
export function previewHtml({ title, description, imageUrl, origin }) {
  const meta = [
    ["og:type", "website"], ["og:site_name", SITE], ["og:title", title], ["og:description", description],
    imageUrl && ["og:image", imageUrl], imageUrl && ["og:image:type", "image/jpeg"],
  ].filter(Boolean).map(([p, c]) => `<meta property="${p}" content="${esc(c)}">`).join("\n")
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="noindex">
${meta}
<meta name="twitter:card" content="${imageUrl ? "summary_large_image" : "summary"}">
<link rel="apple-touch-icon" href="${esc(origin)}/apple-touch-icon.png">
<link rel="icon" type="image/png" href="${esc(origin)}/favicon-192x192.png">
</head><body><p>${esc(title)}</p><p><a href="${esc(origin)}">${SITE}</a></p></body></html>`
}
