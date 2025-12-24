-- =====================================================
-- Migration: Refonte système comportement
-- Date: 2024-12-24
-- Description:
-- - Renommer bareme_comportement en motifs_comportement
-- - Prof peut: cause libre OU sélection motif admin
-- - Admin peut: voir historique complet + CRUD motifs
-- =====================================================

-- 1. Renommer la table bareme_comportement
ALTER TABLE IF EXISTS bareme_comportement RENAME TO motifs_comportement;

-- 2. Renommer la colonne bareme_id dans deductions_points
ALTER TABLE IF EXISTS deductions_points
  RENAME COLUMN bareme_id TO motif_id;

-- 3. Ajouter colonne organisation_id aux motifs (multi-tenant)
ALTER TABLE IF EXISTS motifs_comportement
  ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id) ON DELETE CASCADE;

-- 4. Modifier deductions_points pour supporter cause libre
-- Rendre motif_id nullable et motif obligatoire
ALTER TABLE IF EXISTS deductions_points
  ALTER COLUMN motif_id DROP NOT NULL;

-- Le champ motif reste obligatoire (cause libre OU nom du motif sélectionné)
-- Le champ remarque peut contenir des détails supplémentaires

-- 5. Mettre à jour les policies existantes
DROP POLICY IF EXISTS "Admin full access bareme" ON motifs_comportement;
DROP POLICY IF EXISTS "Professeur lecture bareme" ON motifs_comportement;
DROP POLICY IF EXISTS "Admin full access deductions" ON deductions_points;
DROP POLICY IF EXISTS "Professeur gestion deductions" ON deductions_points;

-- Policies pour motifs_comportement
CREATE POLICY "Admin full access motifs" ON motifs_comportement FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts
      WHERE user_id = auth.uid()
        AND 'admin' = ANY(roles)
        AND actif = true
    )
  );

CREATE POLICY "Professeur lecture motifs" ON motifs_comportement FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts
      WHERE user_id = auth.uid()
        AND ('professeur' = ANY(roles) OR 'admin' = ANY(roles))
        AND actif = true
    )
  );

-- Policies pour deductions_points (admin peut tout voir/supprimer)
CREATE POLICY "Admin full access deductions" ON deductions_points FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts
      WHERE user_id = auth.uid()
        AND 'admin' = ANY(roles)
        AND actif = true
    )
  );

CREATE POLICY "Professeur gestion deductions" ON deductions_points FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM professeur_accounts pa
      WHERE pa.user_id = auth.uid()
        AND ('professeur' = ANY(pa.roles) OR 'admin' = ANY(pa.roles))
        AND pa.actif = true
        AND pa.professeur_id = professeur_id
    )
  );

CREATE POLICY "Professeur lecture deductions" ON deductions_points FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts pa
      WHERE pa.user_id = auth.uid()
        AND ('professeur' = ANY(pa.roles) OR 'admin' = ANY(pa.roles))
        AND pa.actif = true
    )
  );

-- 6. Commentaires
COMMENT ON TABLE motifs_comportement IS 'Motifs prédéfinis créés par les admins pour déductions de points';
COMMENT ON COLUMN deductions_points.motif_id IS 'Référence au motif prédéfini (NULL si cause libre)';
COMMENT ON COLUMN deductions_points.motif IS 'Texte du motif (copié depuis motif prédéfini OU saisi librement)';
