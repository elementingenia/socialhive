// Loads the one record behind a shared link, for its chat preview. What may be
// shown is decided in lib/linkPreview.js. Only ever selects what that needs:
// no seller, no description, no file address.
import { supabaseAdmin as supa } from "@/lib/supabaseAdmin"
import { getSwapSettings, withPhotos } from "@/lib/swapServer"
import {
  linkKind, isId, listingPreview, documentPreview, eventPreview, spaceBookingPreview, genericPreview,
} from "@/lib/linkPreview"

const one = async query => {
  const { data, error } = await query.maybeSingle()
  if (error) throw new Error(error.message)
  return data
}

export async function loadPreview(params) {
  const link = linkKind(params)
  if (!link || !isId(link.id)) return genericPreview()
  const { kind, id } = link
  if (kind === "sb") return spaceBookingPreview()
  if (kind === "doc") return documentPreview(await one(supa.from("documents").select("title, active").eq("id", id)))
  if (kind === "event") {
    return eventPreview(await one(supa.from("events").select(
      "title, event_date, event_time, location, location_type, archived, image_url, club:clubs!club_id(name), movie:movies!movie_id(poster_url), book:books!book_id(cover_url)",
    ).eq("id", id)))
  }
  const [row, settings] = await Promise.all([
    one(supa.from("swap_listings").select("id, type, title, price_dollars, price_is_offers, status, main_photo_id, expires_at, hidden_at, seller:members!member_id(is_test)").eq("id", id)),
    getSwapSettings(),
  ])
  const usable = !!row && settings.live && !row.seller?.is_test
  return listingPreview(usable ? (await withPhotos([row]))[0] : null, { usable })
}
