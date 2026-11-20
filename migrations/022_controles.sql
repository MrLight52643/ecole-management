-- Contrôles notés (filière Coran) : un contrôle porte sur une classe et plusieurs matières.
-- Les parents ne voient un contrôle que lorsque visible = true.

CREATE TABLE IF NOT EXISTS public.controles (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    classe_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
    titre text,
    date_controle date NOT NULL DEFAULT CURRENT_DATE,
    matieres text[] NOT NULL CHECK (cardinality(matieres) > 0),
    visible boolean NOT NULL DEFAULT false,
    cree_par uuid REFERENCES public.professeur_accounts(id) ON DELETE SET NULL,
    organisation_id uuid REFERENCES public.organisations(id),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_controles_classe ON public.controles (classe_id, date_controle DESC);

CREATE TABLE IF NOT EXISTS public.notes_controle (
    controle_id uuid NOT NULL REFERENCES public.controles(id) ON DELETE CASCADE,
    eleve_id uuid NOT NULL REFERENCES public.eleves(id) ON DELETE CASCADE,
    matiere text NOT NULL,
    note numeric(4,2) NOT NULL CHECK (note >= 0 AND note <= 20),
    modifie_par uuid REFERENCES public.professeur_accounts(id) ON DELETE SET NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    PRIMARY KEY (controle_id, eleve_id, matiere)
);

CREATE INDEX IF NOT EXISTS idx_notes_controle_eleve ON public.notes_controle (eleve_id);
