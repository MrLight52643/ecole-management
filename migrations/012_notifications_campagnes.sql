-- Campagnes de notifications push (messages de l'ecole)
-- Historise chaque destinataire pour voir qui a recu, qui a echoue, et relancer

CREATE TABLE IF NOT EXISTS public.notifications_campagnes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organisation_id uuid NOT NULL,
    titre text NOT NULL,
    corps text NOT NULL,
    url text NOT NULL,
    cible jsonb DEFAULT '{}'::jsonb NOT NULL,
    cree_par uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT notifications_campagnes_pkey PRIMARY KEY (id)
);

CREATE INDEX IF NOT EXISTS idx_notifications_campagnes_org
    ON public.notifications_campagnes(organisation_id, created_at DESC);

-- statut : 'envoye' | 'echec' | 'sans_appareil'
ALTER TABLE public.notifications_envoyees
    ADD COLUMN IF NOT EXISTS campagne_id uuid REFERENCES public.notifications_campagnes(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS statut text DEFAULT 'envoye' NOT NULL,
    ADD COLUMN IF NOT EXISTS erreur text,
    ADD COLUMN IF NOT EXISTS relances_manuelles integer DEFAULT 0 NOT NULL;

CREATE INDEX IF NOT EXISTS idx_notifications_envoyees_campagne
    ON public.notifications_envoyees(campagne_id);
