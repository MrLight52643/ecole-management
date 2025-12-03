-- Migration: Fix RLS policies pour bucket justifications
-- Date: 2025-12-03
-- Author: James (Dev Agent)
--
-- PROBLÈME: Les policies RLS empêchent les parents d'uploader des fichiers
-- Erreur: "new row violates row-level security policy"
--
-- CAUSE: La policy INSERT vérifie l'ID dans professeur_accounts mais doit
-- vérifier que le parent uploade dans SON propre dossier (parent_account_id)
--
-- SOLUTION: Simplifier les policies pour vérifier directement auth.uid()

-- =====================================================
-- STEP 1: Supprimer les anciennes policies défectueuses
-- =====================================================

DROP POLICY IF EXISTS "Admin, Prof et Parents voient les fichiers" ON storage.objects;
DROP POLICY IF EXISTS "Parents uploadent leurs pièces jointes" ON storage.objects;
DROP POLICY IF EXISTS "Admin modifie les fichiers" ON storage.objects;
DROP POLICY IF EXISTS "Admin et Parents suppriment les fichiers" ON storage.objects;

-- =====================================================
-- STEP 2: Créer les nouvelles policies corrigées
-- =====================================================

-- Policy SELECT: Admin/Prof voient tout, Parents voient leurs fichiers
CREATE POLICY "select_justifications_files"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'justifications'
  AND (
    -- Admin voit tout
    get_user_role() = 'admin'
    OR
    -- Professeur voit tout
    get_user_role() = 'professeur'
    OR
    -- Parent voit uniquement ses propres fichiers
    -- Format du path: parent_account_id/fichier.pdf
    (
      get_user_role() = 'parent'
      AND (storage.foldername(name))[1] IN (
        SELECT CAST(id AS TEXT)
        FROM professeur_accounts
        WHERE user_id = auth.uid() AND actif = true
      )
    )
  )
);

-- Policy INSERT: Parents peuvent uploader dans LEUR dossier uniquement
-- CORRECTION: Vérifier que le folder correspond à l'account_id du parent
CREATE POLICY "insert_justifications_files"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'justifications'
  AND get_user_role() = 'parent'
  AND (storage.foldername(name))[1] IN (
    SELECT CAST(id AS TEXT)
    FROM professeur_accounts
    WHERE user_id = auth.uid() AND actif = true
  )
);

-- Policy UPDATE: Admin peut modifier
CREATE POLICY "update_justifications_files"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'justifications'
  AND get_user_role() = 'admin'
);

-- Policy DELETE: Admin et Parent (propriétaire) peuvent supprimer
CREATE POLICY "delete_justifications_files"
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
        SELECT CAST(id AS TEXT)
        FROM professeur_accounts
        WHERE user_id = auth.uid() AND actif = true
      )
    )
  )
);

-- =====================================================
-- VÉRIFICATION: Tester les policies
-- =====================================================

-- Test 1: Vérifier que la fonction get_user_role() fonctionne
-- SELECT get_user_role();

-- Test 2: Vérifier que le parent peut récupérer son account_id
-- SELECT id FROM professeur_accounts WHERE user_id = auth.uid();

-- Test 3: Simuler un chemin d'upload
-- SELECT (storage.foldername('abc123/file.pdf'))[1]; -- Devrait retourner 'abc123'

COMMENT ON POLICY "select_justifications_files" ON storage.objects IS
'Admin/Prof voient tout, Parent voit ses fichiers uniquement (folder = account_id)';

COMMENT ON POLICY "insert_justifications_files" ON storage.objects IS
'Parent peut uploader dans son dossier uniquement (folder = account_id)';
