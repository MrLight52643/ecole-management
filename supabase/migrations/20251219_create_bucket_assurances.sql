-- Créer le bucket pour les assurances (public comme pour les photos)
INSERT INTO storage.buckets (id, name, public)
VALUES ('assurances-eleves', 'assurances-eleves', true)
ON CONFLICT (id) DO NOTHING;

-- Politique : Tout le monde peut uploader (authenticated users)
CREATE POLICY "Authenticated users can upload assurances"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'assurances-eleves');

-- Politique : Tout le monde peut lire (public bucket)
CREATE POLICY "Public can read assurances"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'assurances-eleves');

-- Politique : Les admins peuvent supprimer
CREATE POLICY "Admins can delete assurances"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'assurances-eleves'
  AND EXISTS (
    SELECT 1 FROM public.professeur_accounts
    WHERE professeur_accounts.user_id = auth.uid()
      AND 'admin' = ANY(professeur_accounts.roles)
  )
);
