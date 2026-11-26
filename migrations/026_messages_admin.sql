-- Messagerie prof <-> administration (filière Arabe) : un fil par prof et par organisation.
-- Un message peut porter un mini-bilan libre { titre, lignes: [{ libelle, niveau }] }.

CREATE TABLE IF NOT EXISTS public.messages_admin_fils (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    professeur_id uuid NOT NULL REFERENCES public.professeurs(id) ON DELETE CASCADE,
    organisation_id uuid NOT NULL REFERENCES public.organisations(id),
    dernier_message_at timestamptz NOT NULL DEFAULT now(),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (professeur_id, organisation_id)
);

CREATE TABLE IF NOT EXISTS public.messages_admin (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    fil_id uuid NOT NULL REFERENCES public.messages_admin_fils(id) ON DELETE CASCADE,
    auteur text NOT NULL CHECK (auteur IN ('professeur', 'admin')),
    auteur_account_id uuid REFERENCES public.professeur_accounts(id) ON DELETE SET NULL,
    classe_id uuid REFERENCES public.classes(id) ON DELETE SET NULL,
    contenu text NOT NULL DEFAULT '',
    bilan jsonb,
    lu_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (contenu <> '' OR bilan IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_messages_admin_fil ON public.messages_admin (fil_id, created_at);
