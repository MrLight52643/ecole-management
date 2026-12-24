-- Note sur 20 des récitations (Coran et poèmes), saisie côté arabe uniquement. Facultative.
ALTER TABLE public.recitations_coran
    ADD COLUMN IF NOT EXISTS note_sur_20 numeric(4,2) CHECK (note_sur_20 BETWEEN 0 AND 20);

ALTER TABLE public.recitations_poemes
    ADD COLUMN IF NOT EXISTS note_sur_20 numeric(4,2) CHECK (note_sur_20 BETWEEN 0 AND 20);
