-- Sens de recitation du palier 1, choisi par classe ou par eleve.
-- descendant : An-Nas (114) vers An-Naba (78) ; ascendant : An-Naba (78) vers An-Nas (114).
-- Le choix de l'eleve prime sur celui de la classe ; sans choix, le sens est descendant.

ALTER TABLE public.classes
    ADD COLUMN IF NOT EXISTS sens_palier1 text CHECK (sens_palier1 IN ('descendant', 'ascendant'));

ALTER TABLE public.eleves
    ADD COLUMN IF NOT EXISTS sens_palier1 text CHECK (sens_palier1 IN ('descendant', 'ascendant'));
