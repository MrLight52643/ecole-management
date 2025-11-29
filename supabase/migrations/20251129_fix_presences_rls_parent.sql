-- =====================================================
-- Fix RLS Policy pour permettre aux parents de voir les présences
-- =====================================================

-- Supprimer l'ancienne policy "Lecture présences" qui ne permet que admin/prof
DROP POLICY IF EXISTS "Lecture présences" ON presences;

-- La policy "Parents voient présences de leurs enfants" couvre déjà tous les cas
-- (admin, professeur, parent) donc on garde uniquement celle-là

-- Vérification : cette policy existe déjà et couvre tous les rôles
-- Si elle n'existe pas, la recréer (normalement elle existe déjà)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'presences'
      AND policyname = 'Parents voient présences de leurs enfants'
  ) THEN
    CREATE POLICY "Parents voient présences de leurs enfants"
    ON presences
    FOR SELECT
    USING (
      -- Admin voit tout
      get_user_role() = 'admin'
      OR
      -- Professeur voit ses classes
      (
        get_user_role() = 'professeur'
        AND classe_id IN (
          SELECT apc.classe_id FROM affectations_profs_classes apc
          INNER JOIN professeur_accounts pa ON apc.professeur_id = pa.professeur_id
          WHERE pa.user_id = auth.uid() AND pa.actif = true
            AND apc.actif = true AND apc.date_fin IS NULL
        )
      )
      OR
      -- Parent voit présences de ses enfants
      (
        get_user_role() = 'parent'
        AND eleve_id IN (
          SELECT pe.eleve_id FROM parent_eleves pe
          INNER JOIN professeur_accounts pa ON pe.parent_account_id = pa.id
          WHERE pa.user_id = auth.uid() AND pa.actif = true AND pe.actif = true
        )
      )
    );
  END IF;
END $$;
