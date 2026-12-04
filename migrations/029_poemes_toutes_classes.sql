-- Un poeme est visible dans toutes les classes de la filiere (toutes_classes), ou seulement
-- dans les classes de poemes_classes. L'admin choisit ; le prof choisit parmi ses classes.
-- Jusqu'ici, un poeme sans professeur valait pour toutes les classes.

ALTER TABLE public.poemes
    ADD COLUMN IF NOT EXISTS toutes_classes boolean NOT NULL DEFAULT false;

UPDATE public.poemes SET toutes_classes = true WHERE professeur_id IS NULL;
