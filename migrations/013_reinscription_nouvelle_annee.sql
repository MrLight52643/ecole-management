-- Bouton "Nouvelle annee" : bascule tous les eleves actifs en attente de reinscription
-- classe_id_precedente = snapshot du groupe pour restaurer l'etat initial a la reinscription

ALTER TABLE public.eleves
    ADD COLUMN IF NOT EXISTS en_attente_reinscription boolean DEFAULT false NOT NULL,
    ADD COLUMN IF NOT EXISTS classe_id_precedente uuid REFERENCES public.classes(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_eleves_en_attente_reinscription
    ON public.eleves(organisation_id) WHERE en_attente_reinscription = true;
