-- Liens de reunion (Zoom, Meet, ...) partages par le professeur aux parents.
-- Le lien n'est visible des parents que lorsque le prof l'active.
-- Ciblage par eleve : le parent voit la reunion si l'un de ses enfants est
-- destinataire (cible = 'parents') ou appartient a la classe (cible = 'classe').

CREATE TABLE IF NOT EXISTS public.reunions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    professeur_id uuid NOT NULL,
    classe_id uuid NOT NULL,
    organisation_id uuid,
    titre character varying(200) NOT NULL,
    url text NOT NULL,
    cible character varying(20) DEFAULT 'classe' NOT NULL,
    actif boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT reunions_pkey PRIMARY KEY (id),
    CONSTRAINT reunions_cible_check CHECK (cible::text = ANY (ARRAY['classe'::character varying::text, 'parents'::character varying::text])),
    CONSTRAINT reunions_professeur_id_fkey FOREIGN KEY (professeur_id) REFERENCES public.professeurs(id) ON DELETE CASCADE,
    CONSTRAINT reunions_classe_id_fkey FOREIGN KEY (classe_id) REFERENCES public.classes(id) ON DELETE CASCADE,
    CONSTRAINT reunions_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id)
);

CREATE TABLE IF NOT EXISTS public.reunions_destinataires (
    reunion_id uuid NOT NULL,
    eleve_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT reunions_destinataires_pkey PRIMARY KEY (reunion_id, eleve_id),
    CONSTRAINT reunions_destinataires_reunion_id_fkey FOREIGN KEY (reunion_id) REFERENCES public.reunions(id) ON DELETE CASCADE,
    CONSTRAINT reunions_destinataires_eleve_id_fkey FOREIGN KEY (eleve_id) REFERENCES public.eleves(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_reunions_professeur ON public.reunions(professeur_id);
CREATE INDEX IF NOT EXISTS idx_reunions_classe_actif ON public.reunions(classe_id, actif);
CREATE INDEX IF NOT EXISTS idx_reunions_destinataires_eleve ON public.reunions_destinataires(eleve_id);
