-- Devoirs de recitation : le prof assigne a l'avance la sourate/les versets
-- qu'un eleve doit reciter (ex: pour la semaine prochaine). Le jour de la
-- recitation, le formulaire se prefixe automatiquement avec ce devoir.

CREATE TABLE IF NOT EXISTS public.recitations_devoirs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    eleve_id uuid NOT NULL,
    classe_id uuid NOT NULL,
    professeur_id uuid NOT NULL,
    organisation_id uuid,
    sourate_debut_numero integer NOT NULL,
    sourate_debut_nom character varying(100) NOT NULL,
    sourate_fin_numero integer NOT NULL,
    sourate_fin_nom character varying(100) NOT NULL,
    verset_debut integer NOT NULL,
    verset_fin integer NOT NULL,
    consignes text,
    date_prevue date NOT NULL,
    statut character varying(20) DEFAULT 'a_faire' NOT NULL,
    annee_scolaire text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT recitations_devoirs_pkey PRIMARY KEY (id),
    CONSTRAINT recitations_devoirs_statut_check CHECK (statut::text = ANY (ARRAY['a_faire'::character varying::text, 'fait'::character varying::text])),
    CONSTRAINT recitations_devoirs_sourate_debut_check CHECK (sourate_debut_numero >= 1 AND sourate_debut_numero <= 114),
    CONSTRAINT recitations_devoirs_sourate_fin_check CHECK (sourate_fin_numero >= 1 AND sourate_fin_numero <= 114),
    CONSTRAINT recitations_devoirs_sourate_plage_valide CHECK (sourate_fin_numero >= sourate_debut_numero),
    CONSTRAINT recitations_devoirs_verset_debut_check CHECK (verset_debut >= 1),
    CONSTRAINT recitations_devoirs_verset_fin_check CHECK (verset_fin >= 1),
    CONSTRAINT recitations_devoirs_eleve_id_fkey FOREIGN KEY (eleve_id) REFERENCES public.eleves(id) ON DELETE CASCADE,
    CONSTRAINT recitations_devoirs_classe_id_fkey FOREIGN KEY (classe_id) REFERENCES public.classes(id) ON DELETE RESTRICT,
    CONSTRAINT recitations_devoirs_professeur_id_fkey FOREIGN KEY (professeur_id) REFERENCES public.professeurs(id) ON DELETE RESTRICT,
    CONSTRAINT recitations_devoirs_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id)
);

CREATE INDEX IF NOT EXISTS idx_recitations_devoirs_eleve_statut ON public.recitations_devoirs(eleve_id, statut, date_prevue);
CREATE INDEX IF NOT EXISTS idx_recitations_devoirs_classe ON public.recitations_devoirs(classe_id, date_prevue);
CREATE INDEX IF NOT EXISTS idx_recitations_devoirs_organisation ON public.recitations_devoirs(organisation_id);
CREATE INDEX IF NOT EXISTS idx_recitations_devoirs_professeur ON public.recitations_devoirs(professeur_id);

DROP TRIGGER IF EXISTS trigger_auto_org_recitations_devoirs ON public.recitations_devoirs;
CREATE TRIGGER trigger_auto_org_recitations_devoirs
    BEFORE INSERT OR UPDATE ON public.recitations_devoirs
    FOR EACH ROW EXECUTE FUNCTION auto_assign_org_from_eleve();

DROP TRIGGER IF EXISTS trigger_recitations_devoirs_updated_at ON public.recitations_devoirs;
CREATE TRIGGER trigger_recitations_devoirs_updated_at
    BEFORE UPDATE ON public.recitations_devoirs
    FOR EACH ROW EXECUTE FUNCTION update_recitations_updated_at();

-- Lien vers le devoir honore par une recitation enregistree (permet le prefill + le marquage "fait")
ALTER TABLE public.recitations_coran
    ADD COLUMN IF NOT EXISTS devoir_id uuid;

ALTER TABLE public.recitations_coran
    DROP CONSTRAINT IF EXISTS recitations_coran_devoir_id_fkey;

ALTER TABLE public.recitations_coran
    ADD CONSTRAINT recitations_coran_devoir_id_fkey FOREIGN KEY (devoir_id) REFERENCES public.recitations_devoirs(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_recitations_coran_devoir ON public.recitations_coran(devoir_id);
