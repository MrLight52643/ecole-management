-- Migration: Permettre accès public au paramètre periode_inscription_active
-- Date: 2025-12-04
-- Description: La page d'accueil (non authentifiée) doit pouvoir lire ce paramètre

-- Ajouter une policy de lecture publique pour periode_inscription_active
CREATE POLICY "Lecture publique pour periode_inscription_active"
  ON parametres_systeme FOR SELECT
  TO anon
  USING (cle = 'periode_inscription_active');
