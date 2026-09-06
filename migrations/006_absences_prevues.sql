-- Absences prevues declarees par les parents
-- Le parent annonce a l'avance l'absence de son enfant sur une seance
-- Le prof (de la classe) ou l'admin valide : la presence est alors creee en absent justifie
-- Un refus supprime la demande : aucun historique conserve

CREATE TABLE IF NOT EXISTS public.absences_prevues (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    eleve_id uuid NOT NULL,
    classe_id uuid NOT NULL,
    parent_account_id uuid NOT NULL,
    organisation_id uuid,
    date date NOT NULL,
    motif text NOT NULL,
    statut character varying(20) DEFAULT 'en_attente' NOT NULL,
    date_demande timestamp with time zone DEFAULT now() NOT NULL,
    date_traitement timestamp with time zone,
    valideur_id uuid,
    presence_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT absences_prevues_pkey PRIMARY KEY (id),
    CONSTRAINT absences_prevues_statut_check CHECK (statut::text = ANY (ARRAY['en_attente'::character varying::text, 'valide'::character varying::text])),
    CONSTRAINT absences_prevues_eleve_date_key UNIQUE (eleve_id, date),
    CONSTRAINT absences_prevues_eleve_id_fkey FOREIGN KEY (eleve_id) REFERENCES public.eleves(id) ON DELETE CASCADE,
    CONSTRAINT absences_prevues_classe_id_fkey FOREIGN KEY (classe_id) REFERENCES public.classes(id) ON DELETE CASCADE,
    CONSTRAINT absences_prevues_parent_account_id_fkey FOREIGN KEY (parent_account_id) REFERENCES public.professeur_accounts(id),
    CONSTRAINT absences_prevues_valideur_id_fkey FOREIGN KEY (valideur_id) REFERENCES public.professeur_accounts(id),
    CONSTRAINT absences_prevues_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id),
    CONSTRAINT absences_prevues_presence_id_fkey FOREIGN KEY (presence_id) REFERENCES public.presences(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_absences_prevues_organisation ON public.absences_prevues(organisation_id);
CREATE INDEX IF NOT EXISTS idx_absences_prevues_classe ON public.absences_prevues(classe_id);
CREATE INDEX IF NOT EXISTS idx_absences_prevues_parent ON public.absences_prevues(parent_account_id);
CREATE INDEX IF NOT EXISTS idx_absences_prevues_statut ON public.absences_prevues(statut, date);

DROP TRIGGER IF EXISTS trigger_auto_org_absences_prevues ON public.absences_prevues;
CREATE TRIGGER trigger_auto_org_absences_prevues
    BEFORE INSERT OR UPDATE ON public.absences_prevues
    FOR EACH ROW EXECUTE FUNCTION auto_assign_org_from_eleve();
