-- Migration pour créer les politiques RLS multi-organisation
-- Complète la séparation totale des données par organisation

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Fonction pour vérifier si l'utilisateur est admin_system
CREATE OR REPLACE FUNCTION is_admin_system()
RETURNS BOOLEAN AS $$
DECLARE
  account RECORD;
BEGIN
  SELECT role, roles, active_role INTO account
  FROM professeur_accounts
  WHERE user_id = auth.uid()
  LIMIT 1;

  RETURN (
    account.role = 'admin_system' OR
    account.roles @> ARRAY['admin_system']::text[] OR
    account.active_role = 'admin_system'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Fonction pour vérifier si l'utilisateur est admin (ou admin_system)
CREATE OR REPLACE FUNCTION is_admin_or_admin_system()
RETURNS BOOLEAN AS $$
DECLARE
  account RECORD;
BEGIN
  SELECT role, roles, active_role INTO account
  FROM professeur_accounts
  WHERE user_id = auth.uid()
  LIMIT 1;

  RETURN (
    account.role IN ('admin', 'admin_system') OR
    account.roles && ARRAY['admin', 'admin_system']::text[] OR
    account.active_role IN ('admin', 'admin_system')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- POLITIQUES RLS - ELEVES
-- ============================================================================

-- Supprimer anciennes politiques si elles existent
DROP POLICY IF EXISTS "Admins can view students in their org" ON eleves;
DROP POLICY IF EXISTS "Professeurs can view students in their classes" ON eleves;
DROP POLICY IF EXISTS "Parents can view their children" ON eleves;

-- Admin/Admin_system voit les élèves de son organisation
CREATE POLICY "Admins can view students in their org"
  ON eleves FOR SELECT
  USING (
    is_admin_or_admin_system() AND
    organisation_id = get_current_user_organisation_id()
  );

-- Professeur voit les élèves de ses classes (même organisation)
CREATE POLICY "Professeurs can view students in their classes"
  ON eleves FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM affectations_profs_classes apc
      INNER JOIN professeur_accounts pa ON pa.professeur_id = apc.professeur_id
      WHERE pa.user_id = auth.uid()
        AND apc.classe_id IN (
          SELECT classe_id FROM eleves WHERE eleves.id = eleves.id
        )
        AND apc.organisation_id = eleves.organisation_id
    )
  );

-- Parent voit ses enfants uniquement
CREATE POLICY "Parents can view their children"
  ON eleves FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM parent_eleves pe
      INNER JOIN professeur_accounts pa ON pa.user_id = pe.parent_user_id
      WHERE pa.user_id = auth.uid()
        AND pe.eleve_id = eleves.id
        AND pe.organisation_id = eleves.organisation_id
    )
  );

-- ============================================================================
-- POLITIQUES RLS - CLASSES
-- ============================================================================

DROP POLICY IF EXISTS "Admins can view classes in their org" ON classes;
DROP POLICY IF EXISTS "Professeurs can view their assigned classes" ON classes;

-- Admin voit les classes de son organisation
CREATE POLICY "Admins can view classes in their org"
  ON classes FOR SELECT
  USING (
    is_admin_or_admin_system() AND
    organisation_id = get_current_user_organisation_id()
  );

-- Professeur voit ses classes assignées
CREATE POLICY "Professeurs can view their assigned classes"
  ON classes FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM affectations_profs_classes apc
      INNER JOIN professeur_accounts pa ON pa.professeur_id = apc.professeur_id
      WHERE pa.user_id = auth.uid()
        AND apc.classe_id = classes.id
        AND apc.organisation_id = classes.organisation_id
    )
  );

-- ============================================================================
-- POLITIQUES RLS - INSCRIPTIONS
-- ============================================================================

DROP POLICY IF EXISTS "Admins can view inscriptions in their org" ON inscriptions;

-- Admin voit les inscriptions de son organisation
CREATE POLICY "Admins can view inscriptions in their org"
  ON inscriptions FOR SELECT
  USING (
    is_admin_or_admin_system() AND
    organisation_id = get_current_user_organisation_id()
  );

-- ============================================================================
-- POLITIQUES RLS - PROFESSEURS
-- ============================================================================

DROP POLICY IF EXISTS "Admins can view professeurs in their org" ON professeurs;
DROP POLICY IF EXISTS "Professeurs can view own profile" ON professeurs;

-- Admin voit les professeurs de son organisation
CREATE POLICY "Admins can view professeurs in their org"
  ON professeurs FOR SELECT
  USING (
    is_admin_or_admin_system() AND
    organisation_id = get_current_user_organisation_id()
  );

-- Professeur voit son propre profil
CREATE POLICY "Professeurs can view own profile"
  ON professeurs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts pa
      WHERE pa.user_id = auth.uid()
        AND pa.professeur_id = professeurs.id
    )
  );

-- ============================================================================
-- POLITIQUES RLS - PRESENCES
-- ============================================================================

DROP POLICY IF EXISTS "Admins can view presences in their org" ON presences;
DROP POLICY IF EXISTS "Professeurs can view presences of their students" ON presences;
DROP POLICY IF EXISTS "Parents can view presences of their children" ON presences;

-- Admin voit les présences de son organisation
CREATE POLICY "Admins can view presences in their org"
  ON presences FOR SELECT
  USING (
    is_admin_or_admin_system() AND
    organisation_id = get_current_user_organisation_id()
  );

-- Professeur voit les présences de ses élèves
CREATE POLICY "Professeurs can view presences of their students"
  ON presences FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM eleves e
      INNER JOIN affectations_profs_classes apc ON apc.classe_id = e.classe_id
      INNER JOIN professeur_accounts pa ON pa.professeur_id = apc.professeur_id
      WHERE pa.user_id = auth.uid()
        AND e.id = presences.eleve_id
        AND presences.organisation_id = e.organisation_id
    )
  );

-- Parent voit les présences de ses enfants
CREATE POLICY "Parents can view presences of their children"
  ON presences FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM parent_eleves pe
      INNER JOIN professeur_accounts pa ON pa.user_id = pe.parent_user_id
      WHERE pa.user_id = auth.uid()
        AND pe.eleve_id = presences.eleve_id
        AND pe.organisation_id = presences.organisation_id
    )
  );

-- ============================================================================
-- POLITIQUES RLS - RECITATIONS_CORAN
-- ============================================================================

DROP POLICY IF EXISTS "Admins can view recitations in their org" ON recitations_coran;
DROP POLICY IF EXISTS "Professeurs can view recitations of their students" ON recitations_coran;
DROP POLICY IF EXISTS "Parents can view recitations of their children" ON recitations_coran;

-- Admin voit les récitations de son organisation
CREATE POLICY "Admins can view recitations in their org"
  ON recitations_coran FOR SELECT
  USING (
    is_admin_or_admin_system() AND
    organisation_id = get_current_user_organisation_id()
  );

-- Professeur voit les récitations de ses élèves
CREATE POLICY "Professeurs can view recitations of their students"
  ON recitations_coran FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM eleves e
      INNER JOIN affectations_profs_classes apc ON apc.classe_id = e.classe_id
      INNER JOIN professeur_accounts pa ON pa.professeur_id = apc.professeur_id
      WHERE pa.user_id = auth.uid()
        AND e.id = recitations_coran.eleve_id
        AND recitations_coran.organisation_id = e.organisation_id
    )
  );

-- Parent voit les récitations de ses enfants
CREATE POLICY "Parents can view recitations of their children"
  ON recitations_coran FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM parent_eleves pe
      INNER JOIN professeur_accounts pa ON pa.user_id = pe.parent_user_id
      WHERE pa.user_id = auth.uid()
        AND pe.eleve_id = recitations_coran.eleve_id
        AND pe.organisation_id = recitations_coran.organisation_id
    )
  );

-- ============================================================================
-- POLITIQUES RLS - DEDUCTIONS_POINTS
-- ============================================================================

DROP POLICY IF EXISTS "Admins can view deductions in their org" ON deductions_points;
DROP POLICY IF EXISTS "Professeurs can view deductions of their students" ON deductions_points;
DROP POLICY IF EXISTS "Parents can view deductions of their children" ON deductions_points;

-- Admin voit les déductions de son organisation
CREATE POLICY "Admins can view deductions in their org"
  ON deductions_points FOR SELECT
  USING (
    is_admin_or_admin_system() AND
    organisation_id = get_current_user_organisation_id()
  );

-- Professeur voit les déductions de ses élèves
CREATE POLICY "Professeurs can view deductions of their students"
  ON deductions_points FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM eleves e
      INNER JOIN affectations_profs_classes apc ON apc.classe_id = e.classe_id
      INNER JOIN professeur_accounts pa ON pa.professeur_id = apc.professeur_id
      WHERE pa.user_id = auth.uid()
        AND e.id = deductions_points.eleve_id
        AND deductions_points.organisation_id = e.organisation_id
    )
  );

-- Parent voit les déductions de ses enfants
CREATE POLICY "Parents can view deductions of their children"
  ON deductions_points FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM parent_eleves pe
      INNER JOIN professeur_accounts pa ON pa.user_id = pe.parent_user_id
      WHERE pa.user_id = auth.uid()
        AND pe.eleve_id = deductions_points.eleve_id
        AND pe.organisation_id = deductions_points.organisation_id
    )
  );

-- ============================================================================
-- POLITIQUES RLS - SOLDE_POINTS_ELEVES
-- ============================================================================

DROP POLICY IF EXISTS "Admins can view soldes in their org" ON solde_points_eleves;
DROP POLICY IF EXISTS "Professeurs can view soldes of their students" ON solde_points_eleves;
DROP POLICY IF EXISTS "Parents can view soldes of their children" ON solde_points_eleves;

-- Admin voit les soldes de son organisation
CREATE POLICY "Admins can view soldes in their org"
  ON solde_points_eleves FOR SELECT
  USING (
    is_admin_or_admin_system() AND
    organisation_id = get_current_user_organisation_id()
  );

-- Professeur voit les soldes de ses élèves
CREATE POLICY "Professeurs can view soldes of their students"
  ON solde_points_eleves FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM eleves e
      INNER JOIN affectations_profs_classes apc ON apc.classe_id = e.classe_id
      INNER JOIN professeur_accounts pa ON pa.professeur_id = apc.professeur_id
      WHERE pa.user_id = auth.uid()
        AND e.id = solde_points_eleves.eleve_id
        AND solde_points_eleves.organisation_id = e.organisation_id
    )
  );

-- Parent voit les soldes de ses enfants
CREATE POLICY "Parents can view soldes of their children"
  ON solde_points_eleves FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM parent_eleves pe
      INNER JOIN professeur_accounts pa ON pa.user_id = pe.parent_user_id
      WHERE pa.user_id = auth.uid()
        AND pe.eleve_id = solde_points_eleves.eleve_id
        AND pe.organisation_id = solde_points_eleves.organisation_id
    )
  );

-- ============================================================================
-- POLITIQUES RLS - JUSTIFICATIONS
-- ============================================================================

DROP POLICY IF EXISTS "Admins can view justifications in their org" ON justifications;
DROP POLICY IF EXISTS "Professeurs can view justifications of their students" ON justifications;
DROP POLICY IF EXISTS "Parents can view justifications of their children" ON justifications;

-- Admin voit les justifications de son organisation
CREATE POLICY "Admins can view justifications in their org"
  ON justifications FOR SELECT
  USING (
    is_admin_or_admin_system() AND
    organisation_id = get_current_user_organisation_id()
  );

-- Professeur voit les justifications de ses élèves
CREATE POLICY "Professeurs can view justifications of their students"
  ON justifications FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM eleves e
      INNER JOIN affectations_profs_classes apc ON apc.classe_id = e.classe_id
      INNER JOIN professeur_accounts pa ON pa.professeur_id = apc.professeur_id
      WHERE pa.user_id = auth.uid()
        AND e.id = justifications.eleve_id
        AND justifications.organisation_id = e.organisation_id
    )
  );

-- Parent voit les justifications de ses enfants
CREATE POLICY "Parents can view justifications of their children"
  ON justifications FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM parent_eleves pe
      INNER JOIN professeur_accounts pa ON pa.user_id = pe.parent_user_id
      WHERE pa.user_id = auth.uid()
        AND pe.eleve_id = justifications.eleve_id
        AND pe.organisation_id = justifications.organisation_id
    )
  );

-- ============================================================================
-- POLITIQUES RLS - PRISES_EN_CHARGE
-- ============================================================================

DROP POLICY IF EXISTS "Admins can view prises_en_charge in their org" ON prises_en_charge;
DROP POLICY IF EXISTS "Parents can view prises_en_charge of their children" ON prises_en_charge;

-- Admin voit les prises en charge de son organisation
CREATE POLICY "Admins can view prises_en_charge in their org"
  ON prises_en_charge FOR SELECT
  USING (
    is_admin_or_admin_system() AND
    organisation_id = get_current_user_organisation_id()
  );

-- Parent voit les prises en charge de ses enfants
CREATE POLICY "Parents can view prises_en_charge of their children"
  ON prises_en_charge FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM parent_eleves pe
      INNER JOIN professeur_accounts pa ON pa.user_id = pe.parent_user_id
      WHERE pa.user_id = auth.uid()
        AND pe.eleve_id = prises_en_charge.eleve_id
        AND pe.organisation_id = prises_en_charge.organisation_id
    )
  );

-- ============================================================================
-- POLITIQUES RLS - AFFECTATIONS_PROFS_CLASSES
-- ============================================================================

DROP POLICY IF EXISTS "Admins can view affectations in their org" ON affectations_profs_classes;
DROP POLICY IF EXISTS "Professeurs can view their own affectations" ON affectations_profs_classes;

-- Admin voit les affectations de son organisation
CREATE POLICY "Admins can view affectations in their org"
  ON affectations_profs_classes FOR SELECT
  USING (
    is_admin_or_admin_system() AND
    organisation_id = get_current_user_organisation_id()
  );

-- Professeur voit ses propres affectations
CREATE POLICY "Professeurs can view their own affectations"
  ON affectations_profs_classes FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts pa
      WHERE pa.user_id = auth.uid()
        AND pa.professeur_id = affectations_profs_classes.professeur_id
        AND pa.organisation_id = affectations_profs_classes.organisation_id
    )
  );

-- ============================================================================
-- POLITIQUES RLS - SESSIONS_COURS
-- ============================================================================

DROP POLICY IF EXISTS "Admins can view sessions in their org" ON sessions_cours;
DROP POLICY IF EXISTS "Professeurs can view sessions of their classes" ON sessions_cours;

-- Admin voit les sessions de son organisation
CREATE POLICY "Admins can view sessions in their org"
  ON sessions_cours FOR SELECT
  USING (
    is_admin_or_admin_system() AND
    organisation_id = get_current_user_organisation_id()
  );

-- Professeur voit les sessions de ses classes
CREATE POLICY "Professeurs can view sessions of their classes"
  ON sessions_cours FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM affectations_profs_classes apc
      INNER JOIN professeur_accounts pa ON pa.professeur_id = apc.professeur_id
      WHERE pa.user_id = auth.uid()
        AND apc.classe_id = sessions_cours.classe_id
        AND apc.organisation_id = sessions_cours.organisation_id
    )
  );

-- ============================================================================
-- POLITIQUES RLS - BAREME_COMPORTEMENT
-- ============================================================================

DROP POLICY IF EXISTS "Admins can view bareme in their org" ON bareme_comportement;
DROP POLICY IF EXISTS "Professeurs can view bareme of their org" ON bareme_comportement;

-- Admin voit les barèmes de son organisation
CREATE POLICY "Admins can view bareme in their org"
  ON bareme_comportement FOR SELECT
  USING (
    is_admin_or_admin_system() AND
    organisation_id = get_current_user_organisation_id()
  );

-- Professeur voit les barèmes de son organisation
CREATE POLICY "Professeurs can view bareme of their org"
  ON bareme_comportement FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts pa
      WHERE pa.user_id = auth.uid()
        AND pa.organisation_id = bareme_comportement.organisation_id
    )
  );

-- ============================================================================
-- POLITIQUES RLS - PARENT_ELEVES
-- ============================================================================

DROP POLICY IF EXISTS "Admins can view parent_eleves in their org" ON parent_eleves;
DROP POLICY IF EXISTS "Parents can view their own relations" ON parent_eleves;

-- Admin voit les relations parent-élève de son organisation
CREATE POLICY "Admins can view parent_eleves in their org"
  ON parent_eleves FOR SELECT
  USING (
    is_admin_or_admin_system() AND
    organisation_id = get_current_user_organisation_id()
  );

-- Parent voit ses propres relations avec ses enfants
CREATE POLICY "Parents can view their own relations"
  ON parent_eleves FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts pa
      WHERE pa.user_id = auth.uid()
        AND pa.user_id = parent_eleves.parent_user_id
    )
  );

-- ============================================================================
-- POLITIQUES RLS - PUNITIONS
-- ============================================================================

DROP POLICY IF EXISTS "Admins can view punitions in their org" ON punitions;
DROP POLICY IF EXISTS "Professeurs can view punitions of their students" ON punitions;
DROP POLICY IF EXISTS "Parents can view punitions of their children" ON punitions;

-- Admin voit les punitions de son organisation
CREATE POLICY "Admins can view punitions in their org"
  ON punitions FOR SELECT
  USING (
    is_admin_or_admin_system() AND
    organisation_id = get_current_user_organisation_id()
  );

-- Professeur voit les punitions de ses élèves
CREATE POLICY "Professeurs can view punitions of their students"
  ON punitions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM eleves e
      INNER JOIN affectations_profs_classes apc ON apc.classe_id = e.classe_id
      INNER JOIN professeur_accounts pa ON pa.professeur_id = apc.professeur_id
      WHERE pa.user_id = auth.uid()
        AND e.id = punitions.eleve_id
        AND punitions.organisation_id = e.organisation_id
    )
  );

-- Parent voit les punitions de ses enfants
CREATE POLICY "Parents can view punitions of their children"
  ON punitions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM parent_eleves pe
      INNER JOIN professeur_accounts pa ON pa.user_id = pe.parent_user_id
      WHERE pa.user_id = auth.uid()
        AND pe.eleve_id = punitions.eleve_id
        AND pe.organisation_id = punitions.organisation_id
    )
  );

-- ============================================================================
-- COMMENTAIRES
-- ============================================================================

COMMENT ON FUNCTION is_admin_system IS 'Vérifie si l''utilisateur connecté est admin_system';
COMMENT ON FUNCTION is_admin_or_admin_system IS 'Vérifie si l''utilisateur connecté est admin ou admin_system';
