-- =====================================================
-- Migration: Système de Notation Récitations Coran
-- Date: 2025-12-02
-- Description: Table recitations_coran avec mémoire progression
-- =====================================================

-- 1. Créer la table recitations_coran
CREATE TABLE IF NOT EXISTS recitations_coran (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Références
  eleve_id UUID NOT NULL REFERENCES eleves(id) ON DELETE CASCADE,
  professeur_id UUID NOT NULL REFERENCES professeurs(id) ON DELETE RESTRICT,
  classe_id UUID NOT NULL REFERENCES classes(id) ON DELETE RESTRICT,

  -- Détails récitation
  sourate_numero INTEGER NOT NULL CHECK (sourate_numero BETWEEN 1 AND 114),
  sourate_nom VARCHAR(100) NOT NULL, -- Ex: "Al-Fatiha", "Al-Baqara"
  verset_debut INTEGER NOT NULL CHECK (verset_debut >= 1),
  verset_fin INTEGER NOT NULL CHECK (verset_fin >= verset_debut),

  -- Notation
  note VARCHAR(20) NOT NULL CHECK (note IN ('a_refaire', 'assez_bien', 'bien', 'tres_bien', 'excellent')),
  remarque TEXT, -- Commentaire optionnel du professeur

  -- Métadonnées
  date_recitation DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),

  -- Index pour recherche rapide
  CONSTRAINT recitations_versets_valides CHECK (verset_debut <= verset_fin)
);

-- 2. Créer les index pour performance
CREATE INDEX idx_recitations_eleve ON recitations_coran(eleve_id, date_recitation DESC);
CREATE INDEX idx_recitations_professeur ON recitations_coran(professeur_id, date_recitation DESC);
CREATE INDEX idx_recitations_classe ON recitations_coran(classe_id, date_recitation DESC);
CREATE INDEX idx_recitations_sourate ON recitations_coran(eleve_id, sourate_numero, verset_fin DESC);

-- 3. Fonction pour obtenir la dernière progression d'un élève
CREATE OR REPLACE FUNCTION get_derniere_progression_eleve(p_eleve_id UUID)
RETURNS TABLE (
  sourate_numero INTEGER,
  sourate_nom VARCHAR,
  dernier_verset_fin INTEGER
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    r.sourate_numero,
    r.sourate_nom,
    r.verset_fin as dernier_verset_fin
  FROM recitations_coran r
  WHERE r.eleve_id = p_eleve_id
    AND r.note != 'a_refaire' -- Exclure les récitations à refaire
  ORDER BY r.date_recitation DESC, r.created_at DESC
  LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Fonction trigger pour updated_at
CREATE OR REPLACE FUNCTION update_recitations_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_recitations_updated_at
  BEFORE UPDATE ON recitations_coran
  FOR EACH ROW
  EXECUTE FUNCTION update_recitations_updated_at();

-- 5. Row Level Security (RLS)
ALTER TABLE recitations_coran ENABLE ROW LEVEL SECURITY;

-- Admin voit tout
CREATE POLICY "Admin full access recitations"
  ON recitations_coran
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts
      WHERE user_id = auth.uid()
        AND role = 'admin'
        AND actif = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM professeur_accounts
      WHERE user_id = auth.uid()
        AND role = 'admin'
        AND actif = true
    )
  );

-- Professeurs voient/créent récitations de leurs classes
CREATE POLICY "Professeur gestion recitations classes"
  ON recitations_coran
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts pa
      JOIN professeurs p ON pa.professeur_id = p.id
      JOIN affectations_profs_classes apc ON p.id = apc.professeur_id
      WHERE pa.user_id = auth.uid()
        AND pa.role = 'professeur'
        AND pa.actif = true
        AND apc.classe_id = recitations_coran.classe_id
        AND apc.actif = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM professeur_accounts pa
      JOIN professeurs p ON pa.professeur_id = p.id
      JOIN affectations_profs_classes apc ON p.id = apc.professeur_id
      WHERE pa.user_id = auth.uid()
        AND pa.role = 'professeur'
        AND pa.actif = true
        AND apc.classe_id = recitations_coran.classe_id
        AND apc.actif = true
    )
  );

-- Parents voient récitations de leurs enfants (lecture seule)
CREATE POLICY "Parents lecture recitations enfants"
  ON recitations_coran
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts pa
      JOIN parent_eleves pe ON pa.id = pe.parent_account_id
      WHERE pa.user_id = auth.uid()
        AND pa.role = 'parent'
        AND pa.actif = true
        AND pe.eleve_id = recitations_coran.eleve_id
        AND pe.actif = true
    )
  );

-- 6. Commentaires
COMMENT ON TABLE recitations_coran IS 'Enregistrements des récitations du Coran par les élèves';
COMMENT ON COLUMN recitations_coran.sourate_numero IS 'Numéro de la sourate (1-114)';
COMMENT ON COLUMN recitations_coran.verset_debut IS 'Verset de début de la récitation';
COMMENT ON COLUMN recitations_coran.verset_fin IS 'Verset de fin de la récitation';
COMMENT ON COLUMN recitations_coran.note IS 'a_refaire | assez_bien | bien | tres_bien | excellent';
COMMENT ON FUNCTION get_derniere_progression_eleve IS 'Retourne la dernière progression validée d''un élève pour suggérer la suite';
