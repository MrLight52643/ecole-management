-- Migration pour ajouter organisation_id aux tables manquantes
-- Complète la migration 20251205000000_add_multi_organisation.sql

-- 1. Ajouter organisation_id aux tables de suivi
ALTER TABLE presences ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);
ALTER TABLE recitations_coran ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);
ALTER TABLE deductions_points ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);
ALTER TABLE solde_points_eleves ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);
ALTER TABLE punitions ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);
ALTER TABLE justifications ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);
ALTER TABLE prises_en_charge ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);

-- 2. Ajouter organisation_id aux tables de gestion
ALTER TABLE affectations_profs_classes ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);
ALTER TABLE sessions_cours ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);
ALTER TABLE parent_eleves ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);
ALTER TABLE bareme_comportement ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);

-- 3. Créer une fonction pour auto-assigner l'organisation depuis l'élève
CREATE OR REPLACE FUNCTION auto_assign_org_from_eleve()
RETURNS TRIGGER AS $$
BEGIN
  -- Si organisation_id n'est pas défini mais eleve_id l'est
  IF NEW.organisation_id IS NULL AND NEW.eleve_id IS NOT NULL THEN
    SELECT organisation_id INTO NEW.organisation_id
    FROM eleves WHERE id = NEW.eleve_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4. Créer une fonction pour auto-assigner l'organisation depuis la classe
CREATE OR REPLACE FUNCTION auto_assign_org_from_classe()
RETURNS TRIGGER AS $$
BEGIN
  -- Si organisation_id n'est pas défini mais classe_id l'est
  IF NEW.organisation_id IS NULL AND NEW.classe_id IS NOT NULL THEN
    SELECT organisation_id INTO NEW.organisation_id
    FROM classes WHERE id = NEW.classe_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 5. Appliquer les triggers pour auto-assignation via eleve_id
DROP TRIGGER IF EXISTS trigger_auto_org_presences ON presences;
CREATE TRIGGER trigger_auto_org_presences
  BEFORE INSERT OR UPDATE ON presences
  FOR EACH ROW EXECUTE FUNCTION auto_assign_org_from_eleve();

DROP TRIGGER IF EXISTS trigger_auto_org_recitations ON recitations_coran;
CREATE TRIGGER trigger_auto_org_recitations
  BEFORE INSERT OR UPDATE ON recitations_coran
  FOR EACH ROW EXECUTE FUNCTION auto_assign_org_from_eleve();

DROP TRIGGER IF EXISTS trigger_auto_org_deductions ON deductions_points;
CREATE TRIGGER trigger_auto_org_deductions
  BEFORE INSERT OR UPDATE ON deductions_points
  FOR EACH ROW EXECUTE FUNCTION auto_assign_org_from_eleve();

DROP TRIGGER IF EXISTS trigger_auto_org_solde ON solde_points_eleves;
CREATE TRIGGER trigger_auto_org_solde
  BEFORE INSERT OR UPDATE ON solde_points_eleves
  FOR EACH ROW EXECUTE FUNCTION auto_assign_org_from_eleve();

DROP TRIGGER IF EXISTS trigger_auto_org_punitions ON punitions;
CREATE TRIGGER trigger_auto_org_punitions
  BEFORE INSERT OR UPDATE ON punitions
  FOR EACH ROW EXECUTE FUNCTION auto_assign_org_from_eleve();

DROP TRIGGER IF EXISTS trigger_auto_org_justifications ON justifications;
CREATE TRIGGER trigger_auto_org_justifications
  BEFORE INSERT OR UPDATE ON justifications
  FOR EACH ROW EXECUTE FUNCTION auto_assign_org_from_eleve();

DROP TRIGGER IF EXISTS trigger_auto_org_prises_en_charge ON prises_en_charge;
CREATE TRIGGER trigger_auto_org_prises_en_charge
  BEFORE INSERT OR UPDATE ON prises_en_charge
  FOR EACH ROW EXECUTE FUNCTION auto_assign_org_from_eleve();

DROP TRIGGER IF EXISTS trigger_auto_org_parent_eleves ON parent_eleves;
CREATE TRIGGER trigger_auto_org_parent_eleves
  BEFORE INSERT OR UPDATE ON parent_eleves
  FOR EACH ROW EXECUTE FUNCTION auto_assign_org_from_eleve();

-- 6. Appliquer les triggers pour auto-assignation via classe_id
DROP TRIGGER IF EXISTS trigger_auto_org_affectations ON affectations_profs_classes;
CREATE TRIGGER trigger_auto_org_affectations
  BEFORE INSERT OR UPDATE ON affectations_profs_classes
  FOR EACH ROW EXECUTE FUNCTION auto_assign_org_from_classe();

DROP TRIGGER IF EXISTS trigger_auto_org_sessions ON sessions_cours;
CREATE TRIGGER trigger_auto_org_sessions
  BEFORE INSERT OR UPDATE ON sessions_cours
  FOR EACH ROW EXECUTE FUNCTION auto_assign_org_from_classe();

-- 7. Trigger spécial pour bareme_comportement (utilise professeur_accounts)
CREATE OR REPLACE FUNCTION auto_assign_org_from_creator()
RETURNS TRIGGER AS $$
BEGIN
  -- Si organisation_id n'est pas défini mais created_by l'est
  IF NEW.organisation_id IS NULL AND NEW.created_by IS NOT NULL THEN
    SELECT organisation_id INTO NEW.organisation_id
    FROM professeur_accounts WHERE user_id = NEW.created_by;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_auto_org_bareme ON bareme_comportement;
CREATE TRIGGER trigger_auto_org_bareme
  BEFORE INSERT OR UPDATE ON bareme_comportement
  FOR EACH ROW EXECUTE FUNCTION auto_assign_org_from_creator();

-- 8. Mettre à jour les données existantes
-- Propager l'organisation depuis les élèves
UPDATE presences p
SET organisation_id = e.organisation_id
FROM eleves e
WHERE p.eleve_id = e.id AND p.organisation_id IS NULL;

UPDATE recitations_coran r
SET organisation_id = e.organisation_id
FROM eleves e
WHERE r.eleve_id = e.id AND r.organisation_id IS NULL;

UPDATE deductions_points d
SET organisation_id = e.organisation_id
FROM eleves e
WHERE d.eleve_id = e.id AND d.organisation_id IS NULL;

UPDATE solde_points_eleves s
SET organisation_id = e.organisation_id
FROM eleves e
WHERE s.eleve_id = e.id AND s.organisation_id IS NULL;

UPDATE punitions pu
SET organisation_id = e.organisation_id
FROM eleves e
WHERE pu.eleve_id = e.id AND pu.organisation_id IS NULL;

UPDATE justifications j
SET organisation_id = e.organisation_id
FROM eleves e
WHERE j.eleve_id = e.id AND j.organisation_id IS NULL;

UPDATE prises_en_charge pc
SET organisation_id = e.organisation_id
FROM eleves e
WHERE pc.eleve_id = e.id AND pc.organisation_id IS NULL;

UPDATE parent_eleves pe
SET organisation_id = e.organisation_id
FROM eleves e
WHERE pe.eleve_id = e.id AND pe.organisation_id IS NULL;

-- Propager l'organisation depuis les classes
UPDATE affectations_profs_classes apc
SET organisation_id = c.organisation_id
FROM classes c
WHERE apc.classe_id = c.id AND apc.organisation_id IS NULL;

UPDATE sessions_cours sc
SET organisation_id = c.organisation_id
FROM classes c
WHERE sc.classe_id = c.id AND sc.organisation_id IS NULL;

-- Propager l'organisation depuis le créateur pour bareme_comportement
UPDATE bareme_comportement bc
SET organisation_id = pa.organisation_id
FROM professeur_accounts pa
WHERE bc.created_by = pa.user_id AND bc.organisation_id IS NULL;

-- 9. Ajouter des index pour performance
CREATE INDEX IF NOT EXISTS idx_presences_organisation ON presences(organisation_id);
CREATE INDEX IF NOT EXISTS idx_recitations_organisation ON recitations_coran(organisation_id);
CREATE INDEX IF NOT EXISTS idx_deductions_organisation ON deductions_points(organisation_id);
CREATE INDEX IF NOT EXISTS idx_solde_points_organisation ON solde_points_eleves(organisation_id);
CREATE INDEX IF NOT EXISTS idx_punitions_organisation ON punitions(organisation_id);
CREATE INDEX IF NOT EXISTS idx_justifications_organisation ON justifications(organisation_id);
CREATE INDEX IF NOT EXISTS idx_prises_en_charge_organisation ON prises_en_charge(organisation_id);
CREATE INDEX IF NOT EXISTS idx_affectations_organisation ON affectations_profs_classes(organisation_id);
CREATE INDEX IF NOT EXISTS idx_sessions_organisation ON sessions_cours(organisation_id);
CREATE INDEX IF NOT EXISTS idx_parent_eleves_organisation ON parent_eleves(organisation_id);
CREATE INDEX IF NOT EXISTS idx_bareme_organisation ON bareme_comportement(organisation_id);

-- 10. Commentaires
COMMENT ON COLUMN presences.organisation_id IS 'Organisation héritée de l''élève';
COMMENT ON COLUMN recitations_coran.organisation_id IS 'Organisation héritée de l''élève';
COMMENT ON COLUMN deductions_points.organisation_id IS 'Organisation héritée de l''élève';
COMMENT ON COLUMN solde_points_eleves.organisation_id IS 'Organisation héritée de l''élève';
COMMENT ON COLUMN punitions.organisation_id IS 'Organisation héritée de l''élève';
COMMENT ON COLUMN justifications.organisation_id IS 'Organisation héritée de l''élève';
COMMENT ON COLUMN prises_en_charge.organisation_id IS 'Organisation héritée de l''élève';
COMMENT ON COLUMN parent_eleves.organisation_id IS 'Organisation héritée de l''élève';
COMMENT ON COLUMN affectations_profs_classes.organisation_id IS 'Organisation héritée de la classe';
COMMENT ON COLUMN sessions_cours.organisation_id IS 'Organisation héritée de la classe';
COMMENT ON COLUMN bareme_comportement.organisation_id IS 'Organisation héritée du créateur';
