-- Poemes (filiere Coran) : un PDF consultable dans l'application et, pour chaque eleve,
-- le vers ou il s'est arrete. Un poeme sans professeur est commun a toute l'ecole
-- (ajoute par l'admin) ; un poeme de prof n'est visible que dans les classes choisies.

CREATE TABLE IF NOT EXISTS public.poemes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    titre text NOT NULL,
    fichier_path text NOT NULL,
    nb_vers integer NOT NULL CHECK (nb_vers >= 1),
    professeur_id uuid REFERENCES public.professeurs(id) ON DELETE CASCADE,
    cree_par uuid REFERENCES public.professeur_accounts(id) ON DELETE SET NULL,
    organisation_id uuid NOT NULL REFERENCES public.organisations(id),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_poemes_organisation ON public.poemes (organisation_id);

CREATE TABLE IF NOT EXISTS public.poemes_classes (
    poeme_id uuid NOT NULL REFERENCES public.poemes(id) ON DELETE CASCADE,
    classe_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
    PRIMARY KEY (poeme_id, classe_id)
);

CREATE INDEX IF NOT EXISTS idx_poemes_classes_classe ON public.poemes_classes (classe_id);

-- Position d'un eleve = dernier vers_fin marque 'recite' ; 'a_refaire' ne la fait pas avancer
CREATE TABLE IF NOT EXISTS public.recitations_poemes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    poeme_id uuid NOT NULL REFERENCES public.poemes(id) ON DELETE CASCADE,
    eleve_id uuid NOT NULL REFERENCES public.eleves(id) ON DELETE CASCADE,
    professeur_id uuid REFERENCES public.professeurs(id) ON DELETE SET NULL,
    classe_id uuid REFERENCES public.classes(id) ON DELETE SET NULL,
    vers_debut integer NOT NULL CHECK (vers_debut >= 1),
    vers_fin integer NOT NULL,
    resultat varchar(20) NOT NULL CHECK (resultat IN ('recite', 'a_refaire')),
    remarque text,
    date_recitation date NOT NULL DEFAULT CURRENT_DATE,
    organisation_id uuid REFERENCES public.organisations(id),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CHECK (vers_fin >= vers_debut)
);

CREATE INDEX IF NOT EXISTS idx_recitations_poemes_eleve
    ON public.recitations_poemes (eleve_id, poeme_id, date_recitation DESC);
