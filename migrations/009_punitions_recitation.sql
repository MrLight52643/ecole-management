-- Punitions saisies par le professeur lors d'une recitation notee "a refaire".
-- La punition rejoint le systeme existant (table punitions) et devient donc
-- visible par le parent. seuil_atteint vaut 0 et deduction_id reste NULL :
-- ces punitions ne viennent pas du bareme de comportement.

ALTER TABLE public.punitions
    ADD COLUMN IF NOT EXISTS recitation_id uuid REFERENCES public.recitations_coran(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_punitions_recitation ON public.punitions(recitation_id);
