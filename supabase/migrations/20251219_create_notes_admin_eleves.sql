-- Table pour les notes privées admin sur les élèves
CREATE TABLE IF NOT EXISTS public.notes_admin_eleves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  eleve_id UUID NOT NULL REFERENCES public.eleves(id) ON DELETE CASCADE,
  admin_account_id UUID NOT NULL REFERENCES public.professeur_accounts(id) ON DELETE CASCADE,
  organisation_id UUID REFERENCES public.organisations(id) ON DELETE CASCADE,
  contenu TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Index pour performance
CREATE INDEX idx_notes_admin_eleves_eleve_id ON public.notes_admin_eleves(eleve_id);
CREATE INDEX idx_notes_admin_eleves_organisation_id ON public.notes_admin_eleves(organisation_id);

-- Trigger pour updated_at
CREATE TRIGGER set_updated_at_notes_admin_eleves
  BEFORE UPDATE ON public.notes_admin_eleves
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- RLS : Activer Row Level Security
ALTER TABLE public.notes_admin_eleves ENABLE ROW LEVEL SECURITY;

-- Politique : Seuls les admins peuvent voir les notes de leur organisation
CREATE POLICY "Admins can view notes in their organisation"
  ON public.notes_admin_eleves
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.professeur_accounts
      WHERE professeur_accounts.user_id = auth.uid()
        AND professeur_accounts.organisation_id = notes_admin_eleves.organisation_id
        AND 'admin' = ANY(professeur_accounts.roles)
    )
  );

-- Politique : Seuls les admins peuvent créer des notes dans leur organisation
CREATE POLICY "Admins can create notes in their organisation"
  ON public.notes_admin_eleves
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.professeur_accounts
      WHERE professeur_accounts.user_id = auth.uid()
        AND professeur_accounts.organisation_id = notes_admin_eleves.organisation_id
        AND 'admin' = ANY(professeur_accounts.roles)
    )
  );

-- Politique : Seuls les admins peuvent supprimer leurs propres notes
CREATE POLICY "Admins can delete their own notes"
  ON public.notes_admin_eleves
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.professeur_accounts
      WHERE professeur_accounts.user_id = auth.uid()
        AND professeur_accounts.id = notes_admin_eleves.admin_account_id
        AND 'admin' = ANY(professeur_accounts.roles)
    )
  );
