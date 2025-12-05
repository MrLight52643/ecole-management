-- Migration pour ajouter le système multi-organisation
-- Permet de séparer les données par filière (Arabe vs Qoran)

-- 1. Créer la table organisations
CREATE TABLE IF NOT EXISTS organisations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nom TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Insérer les deux organisations par défaut
INSERT INTO organisations (nom, description) VALUES
  ('Filière Arabe', 'Organisation pour les cours d''arabe'),
  ('Filière Qoran', 'Organisation pour les cours de Qoran (enfants, hommes, femmes)')
ON CONFLICT (nom) DO NOTHING;

-- 3. Ajouter organisation_id aux tables principales
ALTER TABLE professeur_accounts ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);
ALTER TABLE professeurs ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);
ALTER TABLE eleves ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);
ALTER TABLE classes ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);
ALTER TABLE inscriptions ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);

-- 4. Créer une fonction pour déterminer l'organisation selon le type de cours
CREATE OR REPLACE FUNCTION get_organisation_id_from_type_cours(type_cours TEXT)
RETURNS UUID AS $$
DECLARE
  org_id UUID;
BEGIN
  -- Si type_cours contient "arabe" (case insensitive) → Filière Arabe
  -- Sinon (qoran enfant/homme/femme) → Filière Qoran
  IF LOWER(type_cours) LIKE '%arabe%' THEN
    SELECT id INTO org_id FROM organisations WHERE nom = 'Filière Arabe' LIMIT 1;
  ELSE
    SELECT id INTO org_id FROM organisations WHERE nom = 'Filière Qoran' LIMIT 1;
  END IF;

  RETURN org_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Mettre à jour les données existantes selon formule_inscription
-- Pour les élèves existants
UPDATE eleves
SET organisation_id = get_organisation_id_from_type_cours(formule_inscription)
WHERE organisation_id IS NULL AND formule_inscription IS NOT NULL;

-- Pour les inscriptions existantes
UPDATE inscriptions
SET organisation_id = get_organisation_id_from_type_cours(formule_inscription)
WHERE organisation_id IS NULL AND formule_inscription IS NOT NULL;

-- 6. Créer un trigger pour auto-assigner l'organisation lors de l'inscription
CREATE OR REPLACE FUNCTION auto_assign_organisation()
RETURNS TRIGGER AS $$
BEGIN
  -- Si organisation_id n'est pas défini mais formule_inscription l'est
  IF NEW.organisation_id IS NULL AND NEW.formule_inscription IS NOT NULL THEN
    NEW.organisation_id := get_organisation_id_from_type_cours(NEW.formule_inscription);
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Appliquer le trigger sur inscriptions
DROP TRIGGER IF EXISTS trigger_auto_assign_organisation_inscription ON inscriptions;
CREATE TRIGGER trigger_auto_assign_organisation_inscription
  BEFORE INSERT OR UPDATE ON inscriptions
  FOR EACH ROW
  EXECUTE FUNCTION auto_assign_organisation();

-- Appliquer le trigger sur eleves
DROP TRIGGER IF EXISTS trigger_auto_assign_organisation_eleve ON eleves;
CREATE TRIGGER trigger_auto_assign_organisation_eleve
  BEFORE INSERT OR UPDATE ON eleves
  FOR EACH ROW
  EXECUTE FUNCTION auto_assign_organisation();

-- 7. Modifier les politiques RLS pour filtrer par organisation
-- Note: Les politiques exactes dépendent de votre configuration RLS actuelle
-- Voici un exemple pour professeur_accounts

-- Supprimer les anciennes politiques si elles existent
DROP POLICY IF EXISTS "Professeurs can view own account" ON professeur_accounts;
DROP POLICY IF EXISTS "Admins can view all accounts in org" ON professeur_accounts;

-- Créer nouvelles politiques avec filtre organisation
CREATE POLICY "Users can view own account"
  ON professeur_accounts FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Admin system can view accounts in their org"
  ON professeur_accounts FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts AS admin_acc
      WHERE admin_acc.user_id = auth.uid()
        AND (admin_acc.role = 'admin_system'
             OR admin_acc.roles @> ARRAY['admin_system']::text[]
             OR admin_acc.active_role = 'admin_system')
        AND (admin_acc.organisation_id = professeur_accounts.organisation_id
             OR admin_acc.organisation_id IS NULL) -- NULL = accès à toutes les orgs
    )
  );

-- 8. Fonction helper pour récupérer l'organisation_id de l'utilisateur connecté
CREATE OR REPLACE FUNCTION get_current_user_organisation_id()
RETURNS UUID AS $$
DECLARE
  org_id UUID;
BEGIN
  SELECT organisation_id INTO org_id
  FROM professeur_accounts
  WHERE user_id = auth.uid()
  LIMIT 1;

  RETURN org_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 9. Ajouter des index pour performance
CREATE INDEX IF NOT EXISTS idx_professeur_accounts_organisation ON professeur_accounts(organisation_id);
CREATE INDEX IF NOT EXISTS idx_professeurs_organisation ON professeurs(organisation_id);
CREATE INDEX IF NOT EXISTS idx_eleves_organisation ON eleves(organisation_id);
CREATE INDEX IF NOT EXISTS idx_classes_organisation ON classes(organisation_id);
CREATE INDEX IF NOT EXISTS idx_inscriptions_organisation ON inscriptions(organisation_id);

-- 10. Commentaires
COMMENT ON TABLE organisations IS 'Table des organisations/filières (Arabe, Qoran)';
COMMENT ON COLUMN professeur_accounts.organisation_id IS 'Organisation à laquelle appartient ce compte. NULL = super admin avec accès à toutes les orgs';
COMMENT ON FUNCTION get_organisation_id_from_type_cours IS 'Détermine l''organisation selon le type de cours';
COMMENT ON FUNCTION get_current_user_organisation_id IS 'Retourne l''organisation_id de l''utilisateur connecté';
