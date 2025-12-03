-- Migration: Ajout du système de photos pour les élèves
-- Date: 3 décembre 2025
-- Description: Ajoute le champ photo_url et configure le storage pour les photos d'élèves

-- =====================================================
-- 1. Ajouter la colonne photo_url dans les tables eleves et inscriptions
-- =====================================================
ALTER TABLE public.eleves
ADD COLUMN IF NOT EXISTS photo_url TEXT;

COMMENT ON COLUMN public.eleves.photo_url IS 'URL de la photo de l''élève stockée dans Supabase Storage';

ALTER TABLE public.inscriptions
ADD COLUMN IF NOT EXISTS photo_url TEXT;

COMMENT ON COLUMN public.inscriptions.photo_url IS 'URL temporaire de la photo uploadée lors de l''inscription';

-- =====================================================
-- 2. Créer le bucket Storage pour les photos d'élèves
-- =====================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'photos-eleves',
  'photos-eleves',
  false, -- Privé, accessible uniquement via RLS
  5242880, -- 5 MB limit
  ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- =====================================================
-- 3. Politiques RLS pour le bucket photos-eleves
-- =====================================================

-- INSERT: Admins et parents (lors de l'inscription) peuvent uploader
CREATE POLICY "Admins et parents peuvent uploader photos eleves"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'photos-eleves'
  AND (
    -- Admin peut tout uploader
    auth.uid() IN (
      SELECT user_id
      FROM professeur_accounts
      WHERE role = 'admin' AND actif = true
    )
    -- Parent peut uploader pour ses enfants (via inscription)
    OR auth.uid() IN (
      SELECT user_id
      FROM professeur_accounts
      WHERE role = 'parent' AND actif = true
    )
  )
);

-- SELECT: Admins, professeurs et parents peuvent voir les photos
CREATE POLICY "Admins, profs et parents peuvent voir photos eleves"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'photos-eleves'
  AND (
    -- Admin peut tout voir
    auth.uid() IN (
      SELECT user_id
      FROM professeur_accounts
      WHERE role = 'admin' AND actif = true
    )
    -- Professeur peut voir toutes les photos
    OR auth.uid() IN (
      SELECT user_id
      FROM professeur_accounts
      WHERE role = 'professeur' AND actif = true
    )
    -- Parent peut voir les photos de ses enfants
    OR auth.uid() IN (
      SELECT pa.user_id
      FROM professeur_accounts pa
      JOIN parent_eleves pe ON pe.parent_account_id = pa.id
      JOIN eleves e ON e.id = pe.eleve_id
      WHERE pa.role = 'parent'
        AND pa.actif = true
        AND pe.actif = true
        AND (storage.foldername(name))[1] = e.id::text
    )
  )
);

-- UPDATE: Admins peuvent modifier les photos
CREATE POLICY "Admins peuvent modifier photos eleves"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'photos-eleves'
  AND auth.uid() IN (
    SELECT user_id
    FROM professeur_accounts
    WHERE role = 'admin' AND actif = true
  )
)
WITH CHECK (
  bucket_id = 'photos-eleves'
  AND auth.uid() IN (
    SELECT user_id
    FROM professeur_accounts
    WHERE role = 'admin' AND actif = true
  )
);

-- DELETE: Admins peuvent supprimer les photos
CREATE POLICY "Admins peuvent supprimer photos eleves"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'photos-eleves'
  AND auth.uid() IN (
    SELECT user_id
    FROM professeur_accounts
    WHERE role = 'admin' AND actif = true
  )
);

-- =====================================================
-- 4. Fonction helper pour nettoyer les anciennes photos
-- =====================================================
CREATE OR REPLACE FUNCTION public.nettoyer_ancienne_photo_eleve(p_eleve_id UUID, p_nouvelle_photo_url TEXT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_ancienne_photo_url TEXT;
  v_ancien_path TEXT;
BEGIN
  -- Récupérer l'ancienne photo
  SELECT photo_url INTO v_ancienne_photo_url
  FROM eleves
  WHERE id = p_eleve_id;

  -- Si une ancienne photo existe et est différente de la nouvelle
  IF v_ancienne_photo_url IS NOT NULL
     AND v_ancienne_photo_url != p_nouvelle_photo_url THEN

    -- Extraire le chemin depuis l'URL complète
    -- Format: https://.../storage/v1/object/public/photos-eleves/[path]
    v_ancien_path := regexp_replace(
      v_ancienne_photo_url,
      '^.*/photos-eleves/',
      ''
    );

    -- Supprimer l'ancien fichier du storage
    DELETE FROM storage.objects
    WHERE bucket_id = 'photos-eleves'
      AND name = v_ancien_path;

  END IF;
END;
$$;

COMMENT ON FUNCTION public.nettoyer_ancienne_photo_eleve IS
'Supprime l''ancienne photo d''un élève du storage lors du remplacement';

-- =====================================================
-- Fin de la migration
-- =====================================================
