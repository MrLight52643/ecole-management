-- Suppression côté professeur : la ligne reste en base et reste visible pour l'admin.
ALTER TABLE public.absences_prevues
    ADD COLUMN IF NOT EXISTS masque_prof boolean NOT NULL DEFAULT false;

ALTER TABLE public.justifications
    ADD COLUMN IF NOT EXISTS masque_prof boolean NOT NULL DEFAULT false;

-- Absences des professeurs, simple information pour l'admin. Sans ligne : présent.
CREATE TABLE IF NOT EXISTS public.absences_professeurs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
    professeur_id uuid NOT NULL REFERENCES public.professeurs(id) ON DELETE CASCADE,
    date date NOT NULL,
    motif text,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (professeur_id, date)
);

CREATE INDEX IF NOT EXISTS idx_absences_professeurs_org_date ON public.absences_professeurs (organisation_id, date);
