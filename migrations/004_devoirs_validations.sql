-- Validation d'un devoir par le professeur, eleve par eleve
-- Permet au parent de voir si le devoir a ete fait

CREATE TABLE IF NOT EXISTS public.devoirs_validations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    devoir_id uuid NOT NULL,
    eleve_id uuid NOT NULL,
    statut text NOT NULL,
    commentaire text,
    valide_par uuid NOT NULL,
    valide_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT devoirs_validations_pkey PRIMARY KEY (id),
    CONSTRAINT devoirs_validations_unique UNIQUE (devoir_id, eleve_id),
    CONSTRAINT devoirs_validations_statut_check CHECK (statut IN ('fait', 'partiel', 'non_fait')),
    CONSTRAINT devoirs_validations_devoir_id_fkey FOREIGN KEY (devoir_id) REFERENCES public.devoirs(id) ON DELETE CASCADE,
    CONSTRAINT devoirs_validations_eleve_id_fkey FOREIGN KEY (eleve_id) REFERENCES public.eleves(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_devoirs_validations_devoir ON public.devoirs_validations(devoir_id);
CREATE INDEX IF NOT EXISTS idx_devoirs_validations_eleve ON public.devoirs_validations(eleve_id);
