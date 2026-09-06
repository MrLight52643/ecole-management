-- Historique des notifications push envoyees
-- Permet de relancer un parent qui n'a pas clique (J+1, J+3, J+5, J+7)

CREATE TABLE IF NOT EXISTS public.notifications_envoyees (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    type text NOT NULL,
    titre text NOT NULL,
    corps text NOT NULL,
    url text NOT NULL,
    eleve_id uuid,
    clique_at timestamp with time zone,
    rappels_envoyes integer DEFAULT 0 NOT NULL,
    dernier_rappel_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT notifications_envoyees_pkey PRIMARY KEY (id)
);

CREATE INDEX IF NOT EXISTS idx_notifications_envoyees_user ON public.notifications_envoyees(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_envoyees_relance
    ON public.notifications_envoyees(created_at, rappels_envoyes)
    WHERE clique_at IS NULL;
