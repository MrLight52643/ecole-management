-- Corrections de la progression par palier faites par un prof ou un admin.
-- Une ligne par sourate changee ; sans ligne, la progression vient des recitations.
-- maitrisee = false : seules les recitations posterieures a updated_at comptent pour la sourate.

CREATE TABLE IF NOT EXISTS public.progression_sourates (
    eleve_id uuid NOT NULL REFERENCES public.eleves(id) ON DELETE CASCADE,
    sourate_numero integer NOT NULL CHECK (sourate_numero BETWEEN 19 AND 114),
    maitrisee boolean NOT NULL,
    modifie_par uuid REFERENCES public.professeur_accounts(id) ON DELETE SET NULL,
    organisation_id uuid REFERENCES public.organisations(id),
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    PRIMARY KEY (eleve_id, sourate_numero)
);
