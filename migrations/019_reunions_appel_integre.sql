-- Reunions : appel video integre (LiveKit auto-heberge) en plus du lien externe.
-- 'lien' = lien Zoom/Meet partage (comportement existant), 'integre' = appel dans l'app (pas d'url).

ALTER TABLE public.reunions
    ADD COLUMN IF NOT EXISTS mode character varying(20) DEFAULT 'lien' NOT NULL;

ALTER TABLE public.reunions
    DROP CONSTRAINT IF EXISTS reunions_mode_check,
    ADD CONSTRAINT reunions_mode_check
        CHECK (mode::text = ANY (ARRAY['lien'::text, 'integre'::text]));

ALTER TABLE public.reunions
    ALTER COLUMN url DROP NOT NULL;
