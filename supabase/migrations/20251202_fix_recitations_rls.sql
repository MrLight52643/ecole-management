-- =====================================================
-- Migration: Fix RLS Récitations Coran pour Professeurs
-- Date: 2025-12-02
-- Description: Correction policy professeur pour permettre l'insertion
-- =====================================================

-- Supprimer l'ancienne policy
DROP POLICY IF EXISTS "Professeur gestion recitations classes" ON recitations_coran;

-- Recréer avec une policy plus permissive pour l'insertion
-- Le professeur peut insérer si :
-- 1. Il est affecté à la classe (classe_id dans la récitation)
-- 2. Le professeur_id dans la récitation correspond à son propre professeur_id

CREATE POLICY "Professeur gestion recitations classes"
  ON recitations_coran
  FOR ALL
  TO authenticated
  USING (
    -- Pour SELECT, UPDATE, DELETE : vérifier affectation à la classe
    EXISTS (
      SELECT 1 FROM professeur_accounts pa
      JOIN professeurs p ON pa.professeur_id = p.id
      JOIN affectations_profs_classes apc ON p.id = apc.professeur_id
      WHERE pa.user_id = auth.uid()
        AND pa.role = 'professeur'
        AND pa.actif = true
        AND apc.classe_id = recitations_coran.classe_id
        AND apc.actif = true
    )
  )
  WITH CHECK (
    -- Pour INSERT : vérifier affectation ET que professeur_id correspond
    EXISTS (
      SELECT 1 FROM professeur_accounts pa
      JOIN professeurs p ON pa.professeur_id = p.id
      JOIN affectations_profs_classes apc ON p.id = apc.professeur_id
      WHERE pa.user_id = auth.uid()
        AND pa.role = 'professeur'
        AND pa.actif = true
        AND apc.classe_id = recitations_coran.classe_id
        AND apc.actif = true
        AND p.id = recitations_coran.professeur_id  -- Vérifier que c'est bien son ID
    )
  );

COMMENT ON POLICY "Professeur gestion recitations classes" ON recitations_coran IS
  'Professeurs peuvent gérer récitations de leurs classes uniquement';
