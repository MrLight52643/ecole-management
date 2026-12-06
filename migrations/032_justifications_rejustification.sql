-- Rejustification apres refus : le parent complete sa demande, le valideur peut clore l'echange.
-- historique : tours precedents [{motif, date_demande, raison_refus, date_refus, valideur_id}]
-- cloturee : decision definitive, le parent ne peut plus rejustifier.

ALTER TABLE public.justifications
    ADD COLUMN IF NOT EXISTS historique jsonb NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS cloturee boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS date_cloture timestamp with time zone;
