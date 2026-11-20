-- Bilans de compétences (filière Arabe) : l'admin ouvre un bilan pour une classe,
-- les profs remplissent un bilan par élève, l'admin valide.
-- Chaque validation fige une version ; les parents ne lisent que les versions.

CREATE TABLE IF NOT EXISTS public.bilan_periodes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    classe_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
    titre text NOT NULL,
    ouvert boolean NOT NULL DEFAULT true,
    cree_par uuid REFERENCES public.professeur_accounts(id) ON DELETE SET NULL,
    organisation_id uuid REFERENCES public.organisations(id),
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_bilan_periodes_classe ON public.bilan_periodes (classe_id, created_at DESC);

-- contenu : domaines, compétences (grille + ajouts du prof) et bilan de l'enseignant
CREATE TABLE IF NOT EXISTS public.bilans (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    periode_id uuid NOT NULL REFERENCES public.bilan_periodes(id) ON DELETE CASCADE,
    eleve_id uuid NOT NULL REFERENCES public.eleves(id) ON DELETE CASCADE,
    contenu jsonb NOT NULL,
    statut text NOT NULL DEFAULT 'a_valider' CHECK (statut IN ('a_valider', 'valide')),
    modifie_par uuid REFERENCES public.professeur_accounts(id) ON DELETE SET NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    UNIQUE (periode_id, eleve_id)
);

CREATE INDEX IF NOT EXISTS idx_bilans_eleve ON public.bilans (eleve_id);

CREATE TABLE IF NOT EXISTS public.bilan_versions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    bilan_id uuid NOT NULL REFERENCES public.bilans(id) ON DELETE CASCADE,
    numero integer NOT NULL,
    contenu jsonb NOT NULL,
    valide_par uuid REFERENCES public.professeur_accounts(id) ON DELETE SET NULL,
    valide_le timestamp with time zone DEFAULT now() NOT NULL,
    UNIQUE (bilan_id, numero)
);
