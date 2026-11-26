-- Grille de bilan personnalisée par période (classe) ; NULL = grille par défaut.

ALTER TABLE public.bilan_periodes ADD COLUMN IF NOT EXISTS grille jsonb;
