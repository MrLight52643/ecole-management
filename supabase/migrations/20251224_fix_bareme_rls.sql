-- =====================================================
-- Migration: Fix RLS policies for bareme_comportement
-- Date: 2024-12-24
-- Description: Corriger les policies RLS pour utiliser roles (array) au lieu de role
-- =====================================================

-- Supprimer les anciennes policies
DROP POLICY IF EXISTS "Admin full access bareme" ON bareme_comportement;
DROP POLICY IF EXISTS "Professeur lecture bareme" ON bareme_comportement;

-- Créer nouvelles policies avec roles (array)
CREATE POLICY "Admin full access bareme" ON bareme_comportement FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts
      WHERE user_id = auth.uid()
        AND 'admin' = ANY(roles)
        AND actif = true
    )
  );

CREATE POLICY "Professeur lecture bareme" ON bareme_comportement FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts
      WHERE user_id = auth.uid()
        AND ('professeur' = ANY(roles) OR 'admin' = ANY(roles))
        AND actif = true
    )
  );

COMMENT ON POLICY "Admin full access bareme" ON bareme_comportement IS 'Admins peuvent tout faire sur le barème';
COMMENT ON POLICY "Professeur lecture bareme" ON bareme_comportement IS 'Professeurs peuvent lire le barème pour déduire des points';
