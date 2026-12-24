-- Note de la direction sur le bilan d'un élève (filière Arabe) : visible par l'admin seulement,
-- jamais copiée dans les versions lues par les parents.
ALTER TABLE public.bilans ADD COLUMN IF NOT EXISTS note_direction text;
