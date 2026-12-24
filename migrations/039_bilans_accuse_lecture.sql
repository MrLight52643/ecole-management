-- Accusé de lecture d'un bilan validé par un parent
ALTER TABLE public.bilan_versions
    ADD COLUMN IF NOT EXISTS lu_le timestamp with time zone,
    ADD COLUMN IF NOT EXISTS lu_par uuid REFERENCES public.professeur_accounts(id) ON DELETE SET NULL;
