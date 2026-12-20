-- Note de tajwid d'un contrôle Coran, à part de la note Coran et hors moyenne.
-- Sans ligne : tajwid activée sur le barème par défaut du contrôle (config_matieres.coran.bareme_tajwid).
-- actif = false : pas de tajwid pour cet élève.

CREATE TABLE IF NOT EXISTS public.tajwid_controle_coran (
    controle_id uuid NOT NULL REFERENCES public.controles(id) ON DELETE CASCADE,
    eleve_id uuid NOT NULL REFERENCES public.eleves(id) ON DELETE CASCADE,
    actif boolean NOT NULL,
    bareme integer CHECK (bareme BETWEEN 1 AND 100),
    note numeric(5,2) CHECK (note >= 0),
    PRIMARY KEY (controle_id, eleve_id),
    CHECK (actif OR (bareme IS NULL AND note IS NULL)),
    CHECK (NOT actif OR bareme IS NOT NULL),
    CHECK (note IS NULL OR note <= bareme)
);

CREATE INDEX IF NOT EXISTS idx_tajwid_controle_coran_eleve ON public.tajwid_controle_coran (eleve_id);
