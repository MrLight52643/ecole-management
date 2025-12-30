-- =====================================================
-- Migration: Autoriser upload assurances pour utilisateurs anonymes
-- Date: 2025-12-29
-- Description: Fix RLS pour permettre uploads lors inscription publique
-- =====================================================

-- Supprimer l'ancienne policy (authenticated only)
DROP POLICY IF EXISTS "Authenticated users can upload assurances" ON storage.objects;

-- Créer nouvelle policy permettant uploads publics ET authentifiés
CREATE POLICY "Public et authentifiés peuvent uploader assurances"
  ON storage.objects
  FOR INSERT
  TO public
  WITH CHECK (bucket_id = 'assurances-eleves');

-- Commentaire
COMMENT ON POLICY "Public et authentifiés peuvent uploader assurances" ON storage.objects
IS 'Permet uploads assurances lors inscription publique (anon) et par admins/parents (auth)';
