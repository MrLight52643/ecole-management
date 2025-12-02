-- =====================================================
-- Migration: Système de Points Comportement
-- Date: 2025-12-02
-- Description: Barème déductions, historique points, punitions
-- =====================================================

-- 1. Table barème des déductions (référentiel des bêtises)
CREATE TABLE IF NOT EXISTS bareme_comportement (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  motif VARCHAR(200) NOT NULL UNIQUE, -- Ex: "Bavardage", "Aller aux toilettes fréquemment"
  points_deduits INTEGER NOT NULL CHECK (points_deduits > 0), -- Ex: 5, 10, 20
  categorie VARCHAR(50), -- Ex: "discipline", "respect", "hygiene"
  description TEXT,
  actif BOOLEAN DEFAULT true,

  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Table historique déductions de points
CREATE TABLE IF NOT EXISTS deductions_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  eleve_id UUID NOT NULL REFERENCES eleves(id) ON DELETE CASCADE,
  professeur_id UUID NOT NULL REFERENCES professeurs(id) ON DELETE RESTRICT,
  classe_id UUID NOT NULL REFERENCES classes(id) ON DELETE RESTRICT,

  bareme_id UUID REFERENCES bareme_comportement(id) ON DELETE SET NULL,
  motif VARCHAR(200) NOT NULL, -- Copie du motif au moment de la déduction
  points_deduits INTEGER NOT NULL CHECK (points_deduits > 0),

  remarque TEXT, -- Commentaire optionnel du professeur
  date_deduction DATE NOT NULL DEFAULT CURRENT_DATE,

  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Table solde points élèves (cache calculé)
CREATE TABLE IF NOT EXISTS solde_points_eleves (
  eleve_id UUID PRIMARY KEY REFERENCES eleves(id) ON DELETE CASCADE,

  points_actuels INTEGER NOT NULL DEFAULT 100 CHECK (points_actuels >= 0 AND points_actuels <= 100),
  total_deduit INTEGER NOT NULL DEFAULT 0, -- Total cumulé depuis début année

  derniere_deduction_date DATE,
  derniere_reinitialisation_date DATE,

  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Table punitions (générées automatiquement selon seuils)
CREATE TABLE IF NOT EXISTS punitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  eleve_id UUID NOT NULL REFERENCES eleves(id) ON DELETE CASCADE,
  deduction_id UUID REFERENCES deductions_points(id) ON DELETE SET NULL,

  type_punition VARCHAR(50) NOT NULL, -- "petite" | "grosse"
  seuil_atteint INTEGER NOT NULL, -- Ex: 90, 80, 60, 40 (points actuels au moment de la punition)
  description TEXT NOT NULL, -- Ex: "Recopier 50 fois...", "Exclusion 1 jour"

  statut VARCHAR(20) DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'effectuee', 'annulee')),
  date_punition DATE NOT NULL DEFAULT CURRENT_DATE,
  date_execution DATE,
  note_execution TEXT,

  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 5. Créer les index pour performance
CREATE INDEX idx_deductions_eleve ON deductions_points(eleve_id, date_deduction DESC);
CREATE INDEX idx_deductions_professeur ON deductions_points(professeur_id, date_deduction DESC);
CREATE INDEX idx_deductions_classe ON deductions_points(classe_id, date_deduction DESC);
CREATE INDEX idx_punitions_eleve ON punitions(eleve_id, date_punition DESC);
CREATE INDEX idx_punitions_statut ON punitions(statut, date_punition DESC);

-- 6. Fonction: Calculer solde actuel élève (depuis début année scolaire)
CREATE OR REPLACE FUNCTION calculer_solde_eleve(p_eleve_id UUID, p_date_debut_annee DATE DEFAULT '2024-09-01')
RETURNS INTEGER AS $$
DECLARE
  v_total_deduit INTEGER;
BEGIN
  -- Calculer total déduit depuis début année
  SELECT COALESCE(SUM(points_deduits), 0)
  INTO v_total_deduit
  FROM deductions_points
  WHERE eleve_id = p_eleve_id
    AND date_deduction >= p_date_debut_annee;

  -- Retourner solde (100 - déductions, minimum 0)
  RETURN GREATEST(0, 100 - v_total_deduit);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 7. Fonction trigger: Mettre à jour solde après déduction
CREATE OR REPLACE FUNCTION update_solde_apres_deduction()
RETURNS TRIGGER AS $$
DECLARE
  v_nouveau_solde INTEGER;
  v_total_deduit INTEGER;
BEGIN
  -- Calculer nouveau solde
  v_nouveau_solde := calculer_solde_eleve(NEW.eleve_id);

  -- Calculer total cumulé
  SELECT COALESCE(SUM(points_deduits), 0)
  INTO v_total_deduit
  FROM deductions_points
  WHERE eleve_id = NEW.eleve_id;

  -- Upsert dans solde_points_eleves
  INSERT INTO solde_points_eleves (
    eleve_id,
    points_actuels,
    total_deduit,
    derniere_deduction_date,
    updated_at
  ) VALUES (
    NEW.eleve_id,
    v_nouveau_solde,
    v_total_deduit,
    NEW.date_deduction,
    now()
  )
  ON CONFLICT (eleve_id) DO UPDATE SET
    points_actuels = v_nouveau_solde,
    total_deduit = v_total_deduit,
    derniere_deduction_date = NEW.date_deduction,
    updated_at = now();

  -- Vérifier seuils punitions et créer automatiquement si nécessaire
  PERFORM generer_punition_si_seuil_atteint(NEW.eleve_id, v_nouveau_solde, NEW.id);

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_solde_apres_deduction
  AFTER INSERT ON deductions_points
  FOR EACH ROW
  EXECUTE FUNCTION update_solde_apres_deduction();

-- 8. Fonction: Générer punition automatique selon seuil
CREATE OR REPLACE FUNCTION generer_punition_si_seuil_atteint(
  p_eleve_id UUID,
  p_solde_actuel INTEGER,
  p_deduction_id UUID
)
RETURNS VOID AS $$
DECLARE
  v_type_punition VARCHAR(50);
  v_description TEXT;
BEGIN
  -- Déterminer type punition selon seuil
  IF p_solde_actuel <= 40 THEN
    v_type_punition := 'grosse';
    v_description := 'Exclusion temporaire (1 jour) + entretien avec les parents';
  ELSIF p_solde_actuel <= 60 THEN
    v_type_punition := 'grosse';
    v_description := 'Recopier 200 fois "Je m''engage à respecter les règles"';
  ELSIF p_solde_actuel <= 80 THEN
    v_type_punition := 'petite';
    v_description := 'Recopier 100 fois "Je dois me concentrer en cours"';
  ELSIF p_solde_actuel <= 90 THEN
    v_type_punition := 'petite';
    v_description := 'Recopier 50 fois "Je respecte le silence en classe"';
  ELSE
    -- Pas de punition au-dessus de 90 points
    RETURN;
  END IF;

  -- Insérer punition (vérifier qu'une punition pour ce seuil n'existe pas déjà)
  INSERT INTO punitions (
    eleve_id,
    deduction_id,
    type_punition,
    seuil_atteint,
    description,
    statut
  )
  SELECT
    p_eleve_id,
    p_deduction_id,
    v_type_punition,
    p_solde_actuel,
    v_description,
    'en_attente'
  WHERE NOT EXISTS (
    -- Éviter doublons punitions pour le même seuil
    SELECT 1 FROM punitions
    WHERE eleve_id = p_eleve_id
      AND seuil_atteint = p_solde_actuel
      AND statut = 'en_attente'
      AND date_punition = CURRENT_DATE
  );
END;
$$ LANGUAGE plpgsql;

-- 9. Fonction trigger: updated_at automatique
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_bareme_updated_at
  BEFORE UPDATE ON bareme_comportement
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trigger_deductions_updated_at
  BEFORE UPDATE ON deductions_points
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trigger_solde_updated_at
  BEFORE UPDATE ON solde_points_eleves
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trigger_punitions_updated_at
  BEFORE UPDATE ON punitions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- 10. Row Level Security (RLS)
ALTER TABLE bareme_comportement ENABLE ROW LEVEL SECURITY;
ALTER TABLE deductions_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE solde_points_eleves ENABLE ROW LEVEL SECURITY;
ALTER TABLE punitions ENABLE ROW LEVEL SECURITY;

-- Admin full access sur tout
CREATE POLICY "Admin full access bareme" ON bareme_comportement FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM professeur_accounts WHERE user_id = auth.uid() AND role = 'admin' AND actif = true));

CREATE POLICY "Admin full access deductions" ON deductions_points FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM professeur_accounts WHERE user_id = auth.uid() AND role = 'admin' AND actif = true));

CREATE POLICY "Admin full access solde" ON solde_points_eleves FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM professeur_accounts WHERE user_id = auth.uid() AND role = 'admin' AND actif = true));

CREATE POLICY "Admin full access punitions" ON punitions FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM professeur_accounts WHERE user_id = auth.uid() AND role = 'admin' AND actif = true));

-- Professeurs: lecture barème, gestion déductions/punitions de leurs classes
CREATE POLICY "Professeur lecture bareme" ON bareme_comportement FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM professeur_accounts WHERE user_id = auth.uid() AND role = 'professeur' AND actif = true));

CREATE POLICY "Professeur gestion deductions" ON deductions_points FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts pa
      JOIN professeurs p ON pa.professeur_id = p.id
      JOIN affectations_profs_classes apc ON p.id = apc.professeur_id
      WHERE pa.user_id = auth.uid()
        AND pa.role = 'professeur'
        AND pa.actif = true
        AND apc.classe_id = deductions_points.classe_id
        AND apc.actif = true
    )
  );

CREATE POLICY "Professeur lecture solde" ON solde_points_eleves FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts pa
      JOIN professeurs p ON pa.professeur_id = p.id
      JOIN affectations_profs_classes apc ON p.id = apc.professeur_id
      JOIN eleves e ON e.classe_id = apc.classe_id
      WHERE pa.user_id = auth.uid()
        AND pa.role = 'professeur'
        AND pa.actif = true
        AND e.id = solde_points_eleves.eleve_id
        AND apc.actif = true
    )
  );

CREATE POLICY "Professeur lecture punitions" ON punitions FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts pa
      JOIN professeurs p ON pa.professeur_id = p.id
      JOIN affectations_profs_classes apc ON p.id = apc.professeur_id
      JOIN eleves e ON e.classe_id = apc.classe_id
      WHERE pa.user_id = auth.uid()
        AND pa.role = 'professeur'
        AND pa.actif = true
        AND e.id = punitions.eleve_id
        AND apc.actif = true
    )
  );

-- Parents: lecture uniquement solde/déductions/punitions de leurs enfants
CREATE POLICY "Parent lecture solde enfants" ON solde_points_eleves FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts pa
      JOIN parent_eleves pe ON pa.id = pe.parent_account_id
      WHERE pa.user_id = auth.uid()
        AND pa.role = 'parent'
        AND pa.actif = true
        AND pe.eleve_id = solde_points_eleves.eleve_id
        AND pe.actif = true
    )
  );

CREATE POLICY "Parent lecture deductions enfants" ON deductions_points FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts pa
      JOIN parent_eleves pe ON pa.id = pe.parent_account_id
      WHERE pa.user_id = auth.uid()
        AND pa.role = 'parent'
        AND pa.actif = true
        AND pe.eleve_id = deductions_points.eleve_id
        AND pe.actif = true
    )
  );

CREATE POLICY "Parent lecture punitions enfants" ON punitions FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts pa
      JOIN parent_eleves pe ON pa.id = pe.parent_account_id
      WHERE pa.user_id = auth.uid()
        AND pa.role = 'parent'
        AND pa.actif = true
        AND pe.eleve_id = punitions.eleve_id
        AND pe.actif = true
    )
  );

-- 11. Données initiales barème (exemples)
INSERT INTO bareme_comportement (motif, points_deduits, categorie, description) VALUES
  ('Bavardage pendant le cours', 5, 'discipline', 'Perturbation du cours par bavardage répété'),
  ('Aller aux toilettes fréquemment', 5, 'hygiene', 'Déplacements fréquents perturbant le cours'),
  ('Se bagarrer en cours', 20, 'discipline', 'Violence physique envers un autre élève'),
  ('Manque de respect envers le professeur', 15, 'respect', 'Insolence ou non-respect de l''autorité'),
  ('Téléphone allumé en cours', 10, 'discipline', 'Utilisation non autorisée du téléphone'),
  ('Retard non justifié', 5, 'ponctualite', 'Arrivée en retard sans justification'),
  ('Oubli du matériel', 5, 'organisation', 'Oubli répété du matériel nécessaire'),
  ('Perturbation volontaire du cours', 10, 'discipline', 'Comportement intentionnellement perturbateur'),
  ('Non-respect des règles sanitaires', 5, 'hygiene', 'Non-respect des consignes d''hygiène'),
  ('Tricherie lors d''un contrôle', 25, 'integrite', 'Tricherie avérée lors d''une évaluation')
ON CONFLICT (motif) DO NOTHING;

-- 12. Commentaires
COMMENT ON TABLE bareme_comportement IS 'Référentiel des bêtises avec points à déduire';
COMMENT ON TABLE deductions_points IS 'Historique des déductions de points comportement';
COMMENT ON TABLE solde_points_eleves IS 'Solde actuel des points comportement par élève (cache calculé)';
COMMENT ON TABLE punitions IS 'Punitions générées automatiquement selon seuils atteints';
COMMENT ON FUNCTION calculer_solde_eleve IS 'Calcule le solde actuel d''un élève depuis début année scolaire';
COMMENT ON FUNCTION generer_punition_si_seuil_atteint IS 'Génère automatiquement une punition si seuil franchi';
