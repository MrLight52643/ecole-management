-- Migration: Système de devoirs
-- Description: Création des tables pour gérer les devoirs assignés par admin/prof aux élèves/classes

-- Table des devoirs
CREATE TABLE IF NOT EXISTS public.devoirs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,

  -- Contenu du devoir
  titre TEXT NOT NULL,
  description TEXT,
  note TEXT, -- Note/commentaire optionnel (peut être ajouté après création)
  deadline TIMESTAMPTZ, -- Date limite optionnelle

  -- Assignation (soit élève individuel, soit classe entière)
  eleve_id UUID REFERENCES public.eleves(id) ON DELETE CASCADE,
  classe_id UUID REFERENCES public.classes(id) ON DELETE CASCADE,

  -- Créateur (admin ou prof)
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Contrainte: doit être assigné soit à un élève, soit à une classe (pas les deux, pas aucun)
  CONSTRAINT devoirs_assignation_check CHECK (
    (eleve_id IS NOT NULL AND classe_id IS NULL) OR
    (eleve_id IS NULL AND classe_id IS NOT NULL)
  )
);

-- Table de tracking "vu" (par élève)
CREATE TABLE IF NOT EXISTS public.devoirs_vus (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  devoir_id UUID NOT NULL REFERENCES public.devoirs(id) ON DELETE CASCADE,
  eleve_id UUID NOT NULL REFERENCES public.eleves(id) ON DELETE CASCADE,
  parent_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  vu_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Un parent ne peut marquer "vu" qu'une seule fois par devoir/élève
  CONSTRAINT devoirs_vus_unique UNIQUE (devoir_id, eleve_id, parent_user_id)
);

-- Index pour performance
CREATE INDEX IF NOT EXISTS idx_devoirs_organisation ON public.devoirs(organisation_id);
CREATE INDEX IF NOT EXISTS idx_devoirs_created_by ON public.devoirs(created_by);
CREATE INDEX IF NOT EXISTS idx_devoirs_eleve ON public.devoirs(eleve_id);
CREATE INDEX IF NOT EXISTS idx_devoirs_classe ON public.devoirs(classe_id);
CREATE INDEX IF NOT EXISTS idx_devoirs_deadline ON public.devoirs(deadline);
CREATE INDEX IF NOT EXISTS idx_devoirs_vus_devoir ON public.devoirs_vus(devoir_id);
CREATE INDEX IF NOT EXISTS idx_devoirs_vus_eleve ON public.devoirs_vus(eleve_id);

-- Trigger pour updated_at
CREATE OR REPLACE FUNCTION public.update_devoirs_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER devoirs_updated_at
  BEFORE UPDATE ON public.devoirs
  FOR EACH ROW
  EXECUTE FUNCTION public.update_devoirs_updated_at();

-- RLS Policies
ALTER TABLE public.devoirs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.devoirs_vus ENABLE ROW LEVEL SECURITY;

-- Policy: Admin peut tout voir/faire dans son organisation
CREATE POLICY "Admin full access devoirs" ON public.devoirs
  FOR ALL
  USING (
    organisation_id IN (
      SELECT organisation_id
      FROM public.professeur_accounts
      WHERE user_id = auth.uid()
      AND (active_role = 'admin' OR role = 'admin')
    )
  );

-- Policy: Professeur peut voir/modifier seulement ses propres devoirs
CREATE POLICY "Prof own devoirs access" ON public.devoirs
  FOR ALL
  USING (
    created_by = auth.uid()
    AND organisation_id IN (
      SELECT organisation_id
      FROM public.professeur_accounts
      WHERE user_id = auth.uid()
      AND (active_role = 'professeur' OR role = 'professeur')
    )
  );

-- Policy: Parent peut voir les devoirs de ses enfants
CREATE POLICY "Parent view devoirs" ON public.devoirs
  FOR SELECT
  USING (
    -- Devoirs assignés à un élève dont le parent est tuteur
    (eleve_id IN (
      SELECT pe.eleve_id
      FROM public.parent_eleves pe
      INNER JOIN public.professeur_accounts pa ON pa.id = pe.parent_account_id
      WHERE pa.user_id = auth.uid()
      AND pa.role = 'parent'
    ))
    OR
    -- Devoirs assignés à la classe d'un enfant du parent
    (classe_id IN (
      SELECT e.classe_id
      FROM public.eleves e
      INNER JOIN public.parent_eleves pe ON pe.eleve_id = e.id
      INNER JOIN public.professeur_accounts pa ON pa.id = pe.parent_account_id
      WHERE pa.user_id = auth.uid()
      AND pa.role = 'parent'
      AND e.classe_id IS NOT NULL
    ))
  );

-- Policy: Admin/Prof peuvent voir tous les statuts "vu" de leur organisation
CREATE POLICY "Admin/Prof view devoirs_vus" ON public.devoirs_vus
  FOR SELECT
  USING (
    devoir_id IN (
      SELECT id FROM public.devoirs
      WHERE organisation_id IN (
        SELECT organisation_id
        FROM public.professeur_accounts
        WHERE user_id = auth.uid()
        AND (active_role IN ('admin', 'professeur') OR role IN ('admin', 'professeur'))
      )
    )
  );

-- Policy: Parent peut voir/créer ses propres marques "vu"
CREATE POLICY "Parent manage own devoirs_vus" ON public.devoirs_vus
  FOR ALL
  USING (parent_user_id = auth.uid())
  WITH CHECK (parent_user_id = auth.uid());

-- Commentaires
COMMENT ON TABLE public.devoirs IS 'Devoirs assignés par admin/prof aux élèves ou classes';
COMMENT ON TABLE public.devoirs_vus IS 'Tracking des devoirs vus par les parents';
COMMENT ON COLUMN public.devoirs.eleve_id IS 'Si assigné à un élève individuel';
COMMENT ON COLUMN public.devoirs.classe_id IS 'Si assigné à toute une classe';
COMMENT ON COLUMN public.devoirs.deadline IS 'Date limite optionnelle';
COMMENT ON COLUMN public.devoirs.note IS 'Note/commentaire optionnel sur le devoir';
