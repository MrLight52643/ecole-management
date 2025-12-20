-- Ajouter colonne assurance_url à la table inscriptions
ALTER TABLE public.inscriptions
ADD COLUMN IF NOT EXISTS assurance_url TEXT;

-- Commentaire
COMMENT ON COLUMN public.inscriptions.assurance_url IS 'URL du document d''assurance (obligatoire à l''inscription)';
