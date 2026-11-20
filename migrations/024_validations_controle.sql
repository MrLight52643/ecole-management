-- Validation par le parent qu'il a vu les notes d'un contrôle de son enfant.
-- Une validation par élève et par contrôle ; elle est retirée si les notes changent.

CREATE TABLE IF NOT EXISTS public.validations_controle (
    controle_id uuid NOT NULL REFERENCES public.controles(id) ON DELETE CASCADE,
    eleve_id uuid NOT NULL REFERENCES public.eleves(id) ON DELETE CASCADE,
    parent_account_id uuid REFERENCES public.professeur_accounts(id) ON DELETE SET NULL,
    valide_le timestamp with time zone DEFAULT now() NOT NULL,
    PRIMARY KEY (controle_id, eleve_id)
);
