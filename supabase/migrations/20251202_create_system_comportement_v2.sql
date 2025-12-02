-- =====================================================
-- Migration: Système de Points Comportement (Version 2)
-- Date: 2025-12-02
-- Description: Barème déductions avec motifs personnalisés, historique points, punitions
-- =====================================================

-- 1. Table barème des déductions (référentiel des bêtises)
CREATE TABLE IF NOT EXISTS bareme_comportement (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  motif VARCHAR(200) NOT NULL UNIQUE,
  points_deduits INTEGER NOT NULL CHECK (points_deduits >= 0), -- Accepter 0 pour motif "Autre"
  categorie VARCHAR(50),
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
  total_deduit INTEGER NOT NULL DEFAULT 0,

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

  type_punition VARCHAR(50) NOT NULL,
  seuil_atteint INTEGER NOT NULL,
  description TEXT NOT NULL,

  statut VARCHAR(20) DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'effectuee', 'annulee')),
  date_punition DATE NOT NULL DEFAULT CURRENT_DATE,
  date_execution DATE,
  note_execution TEXT,

  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 5. Créer les index pour performance
CREATE INDEX IF NOT EXISTS idx_deductions_eleve ON deductions_points(eleve_id, date_deduction DESC);
CREATE INDEX IF NOT EXISTS idx_deductions_professeur ON deductions_points(professeur_id, date_deduction DESC);
CREATE INDEX IF NOT EXISTS idx_deductions_classe ON deductions_points(classe_id, date_deduction DESC);
CREATE INDEX IF NOT EXISTS idx_punitions_eleve ON punitions(eleve_id, date_punition DESC);
CREATE INDEX IF NOT EXISTS idx_punitions_statut ON punitions(statut, date_punition DESC);

-- 6. Fonction: Calculer solde actuel élève (depuis début année scolaire)
CREATE OR REPLACE FUNCTION calculer_solde_eleve(p_eleve_id UUID, p_date_debut_annee DATE DEFAULT '2024-09-01')
RETURNS INTEGER AS $$
DECLARE
  v_total_deduit INTEGER;
BEGIN
  SELECT COALESCE(SUM(points_deduits), 0)
  INTO v_total_deduit
  FROM deductions_points
  WHERE eleve_id = p_eleve_id
    AND date_deduction >= p_date_debut_annee;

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
  v_nouveau_solde := calculer_solde_eleve(NEW.eleve_id);

  SELECT COALESCE(SUM(points_deduits), 0)
  INTO v_total_deduit
  FROM deductions_points
  WHERE eleve_id = NEW.eleve_id;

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

  PERFORM generer_punition_si_seuil_atteint(NEW.eleve_id, v_nouveau_solde, NEW.id);

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_solde_apres_deduction ON deductions_points;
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
    RETURN;
  END IF;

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

DROP TRIGGER IF EXISTS trigger_bareme_updated_at ON bareme_comportement;
CREATE TRIGGER trigger_bareme_updated_at
  BEFORE UPDATE ON bareme_comportement
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS trigger_deductions_updated_at ON deductions_points;
CREATE TRIGGER trigger_deductions_updated_at
  BEFORE UPDATE ON deductions_points
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS trigger_solde_updated_at ON solde_points_eleves;
CREATE TRIGGER trigger_solde_updated_at
  BEFORE UPDATE ON solde_points_eleves
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS trigger_punitions_updated_at ON punitions;
CREATE TRIGGER trigger_punitions_updated_at
  BEFORE UPDATE ON punitions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- 10. Row Level Security (RLS)
ALTER TABLE bareme_comportement ENABLE ROW LEVEL SECURITY;
ALTER TABLE deductions_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE solde_points_eleves ENABLE ROW LEVEL SECURITY;
ALTER TABLE punitions ENABLE ROW LEVEL SECURITY;

-- Admin full access
DROP POLICY IF EXISTS "Admin full access bareme" ON bareme_comportement;
CREATE POLICY "Admin full access bareme" ON bareme_comportement FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM professeur_accounts WHERE user_id = auth.uid() AND role = 'admin' AND actif = true));

DROP POLICY IF EXISTS "Admin full access deductions" ON deductions_points;
CREATE POLICY "Admin full access deductions" ON deductions_points FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM professeur_accounts WHERE user_id = auth.uid() AND role = 'admin' AND actif = true));

DROP POLICY IF EXISTS "Admin full access solde" ON solde_points_eleves;
CREATE POLICY "Admin full access solde" ON solde_points_eleves FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM professeur_accounts WHERE user_id = auth.uid() AND role = 'admin' AND actif = true));

DROP POLICY IF EXISTS "Admin full access punitions" ON punitions;
CREATE POLICY "Admin full access punitions" ON punitions FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM professeur_accounts WHERE user_id = auth.uid() AND role = 'admin' AND actif = true));

-- Professeurs
DROP POLICY IF EXISTS "Professeur lecture bareme" ON bareme_comportement;
CREATE POLICY "Professeur lecture bareme" ON bareme_comportement FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM professeur_accounts WHERE user_id = auth.uid() AND role = 'professeur' AND actif = true));

DROP POLICY IF EXISTS "Professeur gestion deductions" ON deductions_points;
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

DROP POLICY IF EXISTS "Professeur lecture solde" ON solde_points_eleves;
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

DROP POLICY IF EXISTS "Professeur lecture punitions" ON punitions;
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

-- Parents
DROP POLICY IF EXISTS "Parent lecture solde enfants" ON solde_points_eleves;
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

DROP POLICY IF EXISTS "Parent lecture deductions enfants" ON deductions_points;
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

DROP POLICY IF EXISTS "Parent lecture punitions enfants" ON punitions;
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

-- 11. Insérer les nouveaux motifs (15 motifs + catégorie Autres)
INSERT INTO bareme_comportement (motif, points_deduits, categorie, description, actif) VALUES
  -- -5 points
  ('Non-respect envers le professeur', 5, 'respect', 'Manque de respect ou insolence envers le professeur', true),
  ('Utilisation du téléphone pendant le cours', 5, 'discipline', 'Utilisation non autorisée du téléphone en classe', true),
  ('Non-respect envers un(e) camarade de classe', 5, 'respect', 'Manque de respect envers un autre élève', true),
  ('Mauvais comportement à l''extérieur, avant/après le cours', 5, 'discipline', 'Comportement inapproprié hors de la salle de classe', true),
  ('Bagarre', 5, 'discipline', 'Violence physique ou bagarre avec un autre élève', true),
  ('Bavardage', 5, 'discipline', 'Bavardage perturbant le cours', true),
  ('Absence non justifiée au sport sans dérogation', 5, 'ponctualite', 'Absence au cours de sport sans justification valide', true),

  -- -2 points
  ('Retard non justifié', 2, 'ponctualite', 'Arrivée en retard sans justification', true),
  ('Oubli du matériel ou de la tenue', 2, 'organisation', 'Oubli du matériel nécessaire ou de la tenue appropriée', true),
  ('Toilette', 2, 'hygiene', 'Sortie aux toilettes pendant le cours', true),
  ('Position d''assise en classe', 2, 'discipline', 'Position assise non conforme aux règles de la classe', true),
  ('Non-respect du matériel', 2, 'respect', 'Mauvaise utilisation ou dégradation du matériel', true),

  -- -1 point
  ('Sport avec dérogation du bureau', 1, 'organisation', 'Absence au sport avec dérogation officielle du bureau', true),
  ('Travail non fait', 1, 'travail', 'Devoirs ou travail scolaire non effectué', true),
  ('Ablution', 1, 'hygiene', 'Sortie pour effectuer les ablutions', true),

  -- Catégorie "Autres" - Points personnalisables par le professeur
  ('Autre (motif personnalisé)', 0, 'autres', 'Motif personnalisé défini par le professeur avec points variables', true)
ON CONFLICT (motif) DO NOTHING;

-- 12. Commentaires
COMMENT ON TABLE bareme_comportement IS 'Barème des déductions de points comportement - 15 motifs prédéfinis + catégorie Autres personnalisable';
COMMENT ON TABLE deductions_points IS 'Historique des déductions de points comportement';
COMMENT ON TABLE solde_points_eleves IS 'Solde actuel des points comportement par élève (cache calculé)';
COMMENT ON TABLE punitions IS 'Punitions générées automatiquement selon seuils atteints';
COMMENT ON FUNCTION calculer_solde_eleve IS 'Calcule le solde actuel d''un élève depuis début année scolaire';
COMMENT ON FUNCTION generer_punition_si_seuil_atteint IS 'Génère automatiquement une punition si seuil franchi';
