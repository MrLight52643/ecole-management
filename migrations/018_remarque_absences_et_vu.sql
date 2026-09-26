-- Absences prevues : le prof/admin peut laisser une remarque au parent (validation ou refus).
-- Les refus sont desormais conserves (statut 'refuse') pour que le parent retrouve la remarque.

ALTER TABLE public.absences_prevues
    ADD COLUMN IF NOT EXISTS remarque text;

ALTER TABLE public.absences_prevues
    DROP CONSTRAINT IF EXISTS absences_prevues_statut_check,
    ADD CONSTRAINT absences_prevues_statut_check
        CHECK (statut::text = ANY (ARRAY['en_attente'::text, 'valide'::text, 'refuse'::text]));

-- Accuse de lecture : relie la notification a l'objet concerne
-- (comportement, devoir, recitation, absence prevue) pour afficher "vu" cote prof/admin.

ALTER TABLE public.notifications_envoyees
    ADD COLUMN IF NOT EXISTS ref_id uuid;

CREATE INDEX IF NOT EXISTS idx_notifications_envoyees_ref
    ON public.notifications_envoyees(ref_id)
    WHERE ref_id IS NOT NULL;
