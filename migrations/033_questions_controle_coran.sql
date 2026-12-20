-- Évaluation Coran d'un contrôle : chaque élève a son propre nombre de questions.
-- Une question = une sourate, un verset de départ, des points max et la note obtenue.
-- La note de la matière 'coran' dans notes_controle est la somme des notes des questions.

CREATE TABLE IF NOT EXISTS public.questions_controle_coran (
    controle_id uuid NOT NULL REFERENCES public.controles(id) ON DELETE CASCADE,
    eleve_id uuid NOT NULL REFERENCES public.eleves(id) ON DELETE CASCADE,
    ordre integer NOT NULL CHECK (ordre >= 1),
    sourate integer NOT NULL CHECK (sourate BETWEEN 1 AND 114),
    verset integer NOT NULL CHECK (verset >= 1),
    points_max numeric(5,2) NOT NULL CHECK (points_max > 0),
    note numeric(5,2) NOT NULL CHECK (note >= 0 AND note <= points_max),
    PRIMARY KEY (controle_id, eleve_id, ordre)
);

CREATE INDEX IF NOT EXISTS idx_questions_controle_coran_eleve ON public.questions_controle_coran (eleve_id);
