-- Poeme affiche dans les seances de recitation et de revision d'une classe, choisi par le prof.
-- NULL : pas de bloc poeme dans la seance.

ALTER TABLE public.classes
    ADD COLUMN IF NOT EXISTS poeme_seance_id uuid REFERENCES public.poemes(id) ON DELETE SET NULL;
