-- Migration Phase 7: Interface Parent
-- Création de la table de liaison parents-élèves
-- Date: 2025-11-28
-- Author: James (Dev Agent)

-- =====================================================
-- TABLE: parent_eleves
-- Liaison Many-to-Many entre parents et élèves
-- Un parent peut avoir plusieurs enfants
-- Un élève peut avoir plusieurs parents (père, mère, tuteur légal)
-- =====================================================

CREATE TABLE IF NOT EXISTS parent_eleves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Foreign Keys
  parent_account_id UUID NOT NULL REFERENCES professeur_accounts(id) ON DELETE CASCADE,
  eleve_id UUID NOT NULL REFERENCES eleves(id) ON DELETE CASCADE,

  -- Métadonnées
  relation VARCHAR(50), -- 'pere', 'mere', 'tuteur_legal', 'autre'
  contact_principal BOOLEAN DEFAULT false, -- Contact prioritaire pour notifications
  actif BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),

  -- Contraintes
  UNIQUE(parent_account_id, eleve_id)
);

-- =====================================================
-- INDEX pour performance
-- =====================================================

CREATE INDEX idx_parent_eleves_parent ON parent_eleves(parent_account_id);
CREATE INDEX idx_parent_eleves_eleve ON parent_eleves(eleve_id);
CREATE INDEX idx_parent_eleves_actif ON parent_eleves(actif) WHERE actif = true;

-- =====================================================
-- TRIGGER: update_at automatique
-- =====================================================

CREATE OR REPLACE FUNCTION update_parent_eleves_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER parent_eleves_updated_at
  BEFORE UPDATE ON parent_eleves
  FOR EACH ROW
  EXECUTE FUNCTION update_parent_eleves_updated_at();

-- =====================================================
-- RLS (Row Level Security) pour table parent_eleves
-- =====================================================

ALTER TABLE parent_eleves ENABLE ROW LEVEL SECURITY;

-- Policy SELECT: Les parents ne voient que leurs propres liaisons
CREATE POLICY "Parents voient leurs enfants"
ON parent_eleves
FOR SELECT
USING (
  -- Admin voit tout
  get_user_role() = 'admin'
  OR
  -- Parent voit ses propres enfants
  (
    get_user_role() = 'parent'
    AND parent_account_id IN (
      SELECT id FROM professeur_accounts
      WHERE user_id = auth.uid() AND actif = true
    )
  )
);

-- Policy INSERT: Seul admin peut créer des liaisons
CREATE POLICY "Seul admin crée liaisons parent-enfant"
ON parent_eleves
FOR INSERT
WITH CHECK (get_user_role() = 'admin');

-- Policy UPDATE: Seul admin peut modifier
CREATE POLICY "Seul admin modifie liaisons"
ON parent_eleves
FOR UPDATE
USING (get_user_role() = 'admin')
WITH CHECK (get_user_role() = 'admin');

-- Policy DELETE: Seul admin peut supprimer
CREATE POLICY "Seul admin supprime liaisons"
ON parent_eleves
FOR DELETE
USING (get_user_role() = 'admin');

-- =====================================================
-- Mise à jour RLS table PRESENCES pour parents
-- Parents peuvent voir les présences de leurs enfants
-- =====================================================

-- Créer policy SELECT pour parents
CREATE POLICY "Parents voient présences de leurs enfants"
ON presences
FOR SELECT
USING (
  -- Admin voit tout
  get_user_role() = 'admin'
  OR
  -- Professeur voit ses classes
  (
    get_user_role() = 'professeur'
    AND classe_id IN (
      SELECT apc.classe_id FROM affectations_profs_classes apc
      INNER JOIN professeur_accounts pa ON apc.professeur_id = pa.professeur_id
      WHERE pa.user_id = auth.uid() AND pa.actif = true
        AND apc.actif = true AND apc.date_fin IS NULL
    )
  )
  OR
  -- Parent voit présences de ses enfants
  (
    get_user_role() = 'parent'
    AND eleve_id IN (
      SELECT pe.eleve_id FROM parent_eleves pe
      INNER JOIN professeur_accounts pa ON pe.parent_account_id = pa.id
      WHERE pa.user_id = auth.uid() AND pa.actif = true AND pe.actif = true
    )
  )
);

-- =====================================================
-- Mise à jour RLS table ELEVES pour parents
-- Parents peuvent voir les infos de leurs enfants
-- =====================================================

-- Créer policy SELECT pour parents
CREATE POLICY "Parents voient leurs enfants"
ON eleves
FOR SELECT
USING (
  -- Admin voit tout (pas de condition)
  get_user_role() = 'admin'
  OR
  -- Parent voit ses enfants
  (
    get_user_role() = 'parent'
    AND id IN (
      SELECT pe.eleve_id FROM parent_eleves pe
      INNER JOIN professeur_accounts pa ON pe.parent_account_id = pa.id
      WHERE pa.user_id = auth.uid() AND pa.actif = true AND pe.actif = true
    )
  )
);

-- =====================================================
-- TABLE: justifications (Nouvelle table pour Phase 7)
-- Demandes de justification d'absence par parents
-- =====================================================

CREATE TABLE IF NOT EXISTS justifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Foreign Keys
  presence_id UUID NOT NULL REFERENCES presences(id) ON DELETE CASCADE,
  parent_account_id UUID NOT NULL REFERENCES professeur_accounts(id),
  eleve_id UUID NOT NULL REFERENCES eleves(id),

  -- Données justification
  motif TEXT NOT NULL,
  pieces_jointes JSONB, -- URLs Supabase Storage (certificats médicaux, etc.)

  -- Workflow validation
  statut VARCHAR(50) DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'valide', 'refuse')),
  date_demande TIMESTAMPTZ DEFAULT now(),
  date_traitement TIMESTAMPTZ,

  -- Validation (admin ou prof)
  valideur_id UUID REFERENCES professeur_accounts(id),
  note_valideur TEXT,
  raison_refus TEXT,

  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Index pour performance
CREATE INDEX idx_justifications_presence ON justifications(presence_id);
CREATE INDEX idx_justifications_parent ON justifications(parent_account_id);
CREATE INDEX idx_justifications_statut ON justifications(statut);
CREATE INDEX idx_justifications_eleve ON justifications(eleve_id);

-- Trigger updated_at
CREATE TRIGGER justifications_updated_at
  BEFORE UPDATE ON justifications
  FOR EACH ROW
  EXECUTE FUNCTION update_parent_eleves_updated_at();

-- RLS pour justifications
ALTER TABLE justifications ENABLE ROW LEVEL SECURITY;

-- SELECT: Parents voient leurs demandes, Admin/Prof voient tout
CREATE POLICY "Voir justifications selon rôle"
ON justifications
FOR SELECT
USING (
  get_user_role() IN ('admin', 'professeur')
  OR
  (
    get_user_role() = 'parent'
    AND parent_account_id IN (
      SELECT id FROM professeur_accounts
      WHERE user_id = auth.uid() AND actif = true
    )
  )
);

-- INSERT: Parents peuvent créer des demandes pour leurs enfants
CREATE POLICY "Parents créent justifications pour leurs enfants"
ON justifications
FOR INSERT
WITH CHECK (
  get_user_role() = 'parent'
  AND eleve_id IN (
    SELECT pe.eleve_id FROM parent_eleves pe
    INNER JOIN professeur_accounts pa ON pe.parent_account_id = pa.id
    WHERE pa.user_id = auth.uid() AND pa.actif = true AND pe.actif = true
  )
);

-- UPDATE: Admin/Prof peuvent valider, Parents peuvent modifier si en_attente
CREATE POLICY "Validation justifications"
ON justifications
FOR UPDATE
USING (
  -- Admin/Prof peuvent valider
  get_user_role() IN ('admin', 'professeur')
  OR
  -- Parent peut modifier si en_attente
  (
    get_user_role() = 'parent'
    AND statut = 'en_attente'
    AND parent_account_id IN (
      SELECT id FROM professeur_accounts
      WHERE user_id = auth.uid() AND actif = true
    )
  )
)
WITH CHECK (
  get_user_role() IN ('admin', 'professeur', 'parent')
);

-- DELETE: Seul parent peut supprimer sa demande si en_attente
CREATE POLICY "Parents suppriment justifications en attente"
ON justifications
FOR DELETE
USING (
  get_user_role() = 'parent'
  AND statut = 'en_attente'
  AND parent_account_id IN (
    SELECT id FROM professeur_accounts
    WHERE user_id = auth.uid() AND actif = true
  )
);

-- =====================================================
-- COMMENTAIRES pour documentation
-- =====================================================

COMMENT ON TABLE parent_eleves IS 'Liaison Many-to-Many entre comptes parents et élèves. Un parent peut avoir plusieurs enfants.';
COMMENT ON TABLE justifications IS 'Demandes de justification d''absence soumises par les parents, validées par admin/prof.';

COMMENT ON COLUMN parent_eleves.relation IS 'Type de relation: pere, mere, tuteur_legal, autre';
COMMENT ON COLUMN parent_eleves.contact_principal IS 'Indique si ce parent est le contact prioritaire pour notifications';
COMMENT ON COLUMN justifications.pieces_jointes IS 'URLs des pièces jointes stockées dans Supabase Storage (JSON array)';
COMMENT ON COLUMN justifications.statut IS 'État de la demande: en_attente, valide, refuse';
