-- Barème choisi par matière (et non plus /20 fixe), et unité de récitation facultative
-- (vers ou hadiths) dont le prof saisit le nombre récité par élève.
-- config_matieres : { "<matiere>": { "bareme": 20, "unite": "vers" | "hadiths" | null } }

ALTER TABLE public.controles
    ADD COLUMN IF NOT EXISTS config_matieres jsonb NOT NULL DEFAULT '{}'::jsonb;

UPDATE public.controles
SET config_matieres = (
    SELECT jsonb_object_agg(m, jsonb_build_object('bareme', 20, 'unite', NULL))
    FROM unnest(matieres) AS m
)
WHERE config_matieres = '{}'::jsonb;

ALTER TABLE public.notes_controle DROP CONSTRAINT IF EXISTS notes_controle_note_check;
ALTER TABLE public.notes_controle ALTER COLUMN note TYPE numeric(5,2);
ALTER TABLE public.notes_controle ADD CONSTRAINT notes_controle_note_check CHECK (note >= 0);

ALTER TABLE public.notes_controle
    ADD COLUMN IF NOT EXISTS nb_recites integer CHECK (nb_recites >= 0);
