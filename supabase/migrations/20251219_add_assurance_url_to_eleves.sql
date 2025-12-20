-- Ajouter colonne assurance_url à la table eleves
ALTER TABLE public.eleves
ADD COLUMN IF NOT EXISTS assurance_url TEXT;

-- Commentaire
COMMENT ON COLUMN public.eleves.assurance_url IS 'URL du document d''assurance de l''élève';
