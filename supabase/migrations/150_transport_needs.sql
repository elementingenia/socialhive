-- 150_transport_needs.sql
--
-- Transport Needs (Iain, 2026-12-10,
-- Element_Happenings_Transport_Needs_Scope_Answered). A resident asks for a
-- lift; residents who have joined as helpers ("Happy to drive sometimes",
-- hub_followers hub_type 'transport_helpers') are told and can offer. The
-- requester accepts one offer per leg (out / back). Once accepted, the two
-- see each other's contact details, and the trip shows in both calendars.
--
-- All new tables are service-role only (RLS on, no policies); every read
-- and write goes through app/api/transport. Grants per Coding Standard #10.
--
-- Additive. Safe to run before the code deploys. Safe to run repeatedly.

BEGIN;

CREATE TABLE IF NOT EXISTS public.transport_requests (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id           UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  -- Who is travelling. The requester may or may not be one of them (a
  -- request made on behalf of a resident who isn't on the app).
  requester_travelling   BOOLEAN NOT NULL DEFAULT true,
  traveller_member_ids   UUID[] NOT NULL DEFAULT '{}',
  traveller_contact_ids  UUID[] NOT NULL DEFAULT '{}',
  guest_names            TEXT[] NOT NULL DEFAULT '{}',
  bags                   TEXT NOT NULL DEFAULT 'none'
                           CHECK (bags IN ('none', 'small', 'large', 'several')),
  mobility               TEXT[] NOT NULL DEFAULT '{}',
  mobility_other         TEXT CHECK (mobility_other IS NULL OR length(mobility_other) <= 120),
  -- Shown to every helper / only to the accepted helper(s).
  destination_public     TEXT NOT NULL CHECK (length(trim(destination_public)) BETWEEN 1 AND 80),
  destination_address    TEXT CHECK (destination_address IS NULL OR length(destination_address) <= 200),
  trip_date              DATE NOT NULL,
  pickup_time            TIME NOT NULL,
  trip_type              TEXT NOT NULL DEFAULT 'one_way' CHECK (trip_type IN ('one_way', 'return')),
  return_mode            TEXT CHECK (return_mode IS NULL OR return_mode IN ('wait', 'call')),
  wait_minutes           INTEGER CHECK (wait_minutes IS NULL OR wait_minutes BETWEEN 5 AND 720),
  fuel_contribution      BOOLEAN NOT NULL DEFAULT false,
  auto_broadcast         BOOLEAN NOT NULL DEFAULT false,
  broadcast_at           TIMESTAMPTZ,
  notes                  TEXT CHECK (notes IS NULL OR length(notes) <= 500),
  status                 TEXT NOT NULL DEFAULT 'open'
                           CHECK (status IN ('open', 'covered', 'cancelled', 'closed')),
  out_offer_id           UUID,
  back_offer_id          UUID,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT transport_requests_return_shape CHECK (
    (trip_type = 'one_way' AND return_mode IS NULL AND wait_minutes IS NULL AND back_offer_id IS NULL)
    OR (trip_type = 'return' AND return_mode IS NOT NULL
        AND (return_mode = 'call' OR wait_minutes IS NOT NULL))
  )
);
CREATE INDEX IF NOT EXISTS transport_requests_status_date_idx ON public.transport_requests (status, trip_date);
CREATE INDEX IF NOT EXISTS transport_requests_requester_idx   ON public.transport_requests (requester_id);

CREATE TABLE IF NOT EXISTS public.transport_offers (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id  UUID NOT NULL REFERENCES public.transport_requests(id) ON DELETE CASCADE,
  helper_id   UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  legs        TEXT NOT NULL DEFAULT 'both' CHECK (legs IN ('out', 'back', 'both')),
  note        TEXT CHECK (note IS NULL OR length(note) <= 300),
  -- offered        provisional, waiting for the requester
  -- accepted       chosen for at least one leg
  -- change_pending accepted, but the requester changed the trip and the
  --                helper hasn't said yes or no yet (scope Q6)
  -- withdrawn / not_needed / declined_change / cancelled: finished
  status      TEXT NOT NULL DEFAULT 'offered'
                CHECK (status IN ('offered', 'accepted', 'change_pending', 'withdrawn',
                                  'not_needed', 'declined_change', 'cancelled')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- One live offer per helper per request; a helper can offer again after
-- withdrawing or being told it wasn't needed.
CREATE UNIQUE INDEX IF NOT EXISTS transport_offers_one_live
  ON public.transport_offers (request_id, helper_id)
  WHERE status IN ('offered', 'accepted', 'change_pending');
CREATE INDEX IF NOT EXISTS transport_offers_helper_idx ON public.transport_offers (helper_id);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'transport_requests_out_offer_fk') THEN
    ALTER TABLE public.transport_requests ADD CONSTRAINT transport_requests_out_offer_fk
      FOREIGN KEY (out_offer_id) REFERENCES public.transport_offers(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'transport_requests_back_offer_fk') THEN
    ALTER TABLE public.transport_requests ADD CONSTRAINT transport_requests_back_offer_fk
      FOREIGN KEY (back_offer_id) REFERENCES public.transport_offers(id) ON DELETE SET NULL;
  END IF;
END $$;

-- "Pause alerts until" for helpers (away mute). Helpers themselves are
-- hub_followers rows (hub_type 'transport_helpers'), same as any Join.
CREATE TABLE IF NOT EXISTS public.transport_helper_away (
  member_id   UUID PRIMARY KEY REFERENCES public.members(id) ON DELETE CASCADE,
  until_date  DATE NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.transport_requests    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transport_offers      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transport_helper_away ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.transport_requests    TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.transport_offers      TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.transport_helper_away TO service_role;

-- The switch: off / admins / everyone. 'transport' hub_settings row only.
ALTER TABLE public.hub_settings ADD COLUMN IF NOT EXISTS transport_mode TEXT NOT NULL DEFAULT 'off';
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hub_settings_transport_mode_check') THEN
    ALTER TABLE public.hub_settings ADD CONSTRAINT hub_settings_transport_mode_check
      CHECK (transport_mode IN ('off', 'admins', 'everyone'));
  END IF;
END $$;
INSERT INTO public.hub_settings (hub_type, transport_mode) VALUES ('transport', 'off')
ON CONFLICT (hub_type) DO NOTHING;

COMMIT;
