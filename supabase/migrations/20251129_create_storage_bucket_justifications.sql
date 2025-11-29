-- Migration Phase 8: Upload pièces jointes justifications
-- Création du bucket Supabase Storage pour les justifications
-- Date: 2025-11-29
-- Author: James (Dev Agent)

-- =====================================================
-- BUCKET: justifications
-- Stockage des pièces jointes (certificats médicaux, etc.)
-- =====================================================

-- Créer le bucket (si non existant)
INSERT INTO storage.buckets (id, name, public)
VALUES ('justifications', 'justifications', false)
ON CONFLICT (id) DO NOTHING;

-- =====================================================
-- POLICIES pour bucket justifications
-- =====================================================

-- Policy SELECT: Admin/Prof/Parent peuvent voir les fichiers
CREATE POLICY "Admin, Prof et Parents voient les fichiers"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'justifications'
  AND (
    -- Admin voit tout
    get_user_role() = 'admin'
    OR
    -- Prof voit tout
    get_user_role() = 'professeur'
    OR
    -- Parent voit uniquement ses propres fichiers
    (
      get_user_role() = 'parent'
      AND (storage.foldername(name))[1] IN (
        SELECT CAST(pa.id AS TEXT)
        FROM professeur_accounts pa
        WHERE pa.user_id = auth.uid() AND pa.actif = true
      )
    )
  )
);

-- Policy INSERT: Seuls les parents peuvent upload des fichiers
CREATE POLICY "Parents uploadent leurs pièces jointes"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'justifications'
  AND get_user_role() = 'parent'
  AND (storage.foldername(name))[1] IN (
    SELECT CAST(pa.id AS TEXT)
    FROM professeur_accounts pa
    WHERE pa.user_id = auth.uid() AND pa.actif = true
  )
);

-- Policy UPDATE: Admin peut modifier
CREATE POLICY "Admin modifie les fichiers"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'justifications'
  AND get_user_role() = 'admin'
);

-- Policy DELETE: Admin et Parent (propriétaire) peuvent supprimer
CREATE POLICY "Admin et Parents suppriment les fichiers"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'justifications'
  AND (
    -- Admin peut tout supprimer
    get_user_role() = 'admin'
    OR
    -- Parent ne peut supprimer que ses propres fichiers
    (
      get_user_role() = 'parent'
      AND (storage.foldername(name))[1] IN (
        SELECT CAST(pa.id AS TEXT)
        FROM professeur_accounts pa
        WHERE pa.user_id = auth.uid() AND pa.actif = true
      )
    )
  )
);

-- =====================================================
-- COMMENTAIRES pour documentation
-- =====================================================

COMMENT ON COLUMN storage.buckets.id IS 'Bucket justifications pour stocker les pièces jointes (certificats médicaux, etc.)';
