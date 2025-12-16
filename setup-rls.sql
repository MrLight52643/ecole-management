-- ============================================
-- SCRIPT D'ACTIVATION RLS - SÉCURITÉ PRODUCTION
-- ============================================
-- À exécuter dans Supabase Dashboard → SQL Editor
-- ============================================

-- 1. ACTIVER RLS SUR TOUTES LES TABLES
-- ============================================

ALTER TABLE eleves ENABLE ROW LEVEL SECURITY;
ALTER TABLE classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE presences ENABLE ROW LEVEL SECURITY;
ALTER TABLE inscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE justifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE parents ENABLE ROW LEVEL SECURITY;
ALTER TABLE groupes ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions_cours ENABLE ROW LEVEL SECURITY;
ALTER TABLE formules ENABLE ROW LEVEL SECURITY;
ALTER TABLE prises_en_charge ENABLE ROW LEVEL SECURITY;
ALTER TABLE organisations ENABLE ROW LEVEL SECURITY;
ALTER TABLE cycles_scolaires ENABLE ROW LEVEL SECURITY;

-- 2. POLICIES POUR LES ADMINS
-- ============================================
-- Les admins ont accès complet à tout

-- Eleves
CREATE POLICY "Admins: Full access to eleves"
ON eleves
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM professeur_accounts
    WHERE user_id = auth.uid()
    AND (active_role = 'admin' OR role = 'admin')
  )
);

-- Classes
CREATE POLICY "Admins: Full access to classes"
ON classes
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM professeur_accounts
    WHERE user_id = auth.uid()
    AND (active_role = 'admin' OR role = 'admin')
  )
);

-- Presences
CREATE POLICY "Admins: Full access to presences"
ON presences
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM professeur_accounts
    WHERE user_id = auth.uid()
    AND (active_role = 'admin' OR role = 'admin')
  )
);

-- Inscriptions
CREATE POLICY "Admins: Full access to inscriptions"
ON inscriptions
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM professeur_accounts
    WHERE user_id = auth.uid()
    AND (active_role = 'admin' OR role = 'admin')
  )
);

-- Justifications
CREATE POLICY "Admins: Full access to justifications"
ON justifications
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM professeur_accounts
    WHERE user_id = auth.uid()
    AND (active_role = 'admin' OR role = 'admin')
  )
);

-- Parents
CREATE POLICY "Admins: Full access to parents"
ON parents
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM professeur_accounts
    WHERE user_id = auth.uid()
    AND (active_role = 'admin' OR role = 'admin')
  )
);

-- Groupes
CREATE POLICY "Admins: Full access to groupes"
ON groupes
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM professeur_accounts
    WHERE user_id = auth.uid()
    AND (active_role = 'admin' OR role = 'admin')
  )
);

-- Sessions cours
CREATE POLICY "Admins: Full access to sessions_cours"
ON sessions_cours
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM professeur_accounts
    WHERE user_id = auth.uid()
    AND (active_role = 'admin' OR role = 'admin')
  )
);

-- Formules
CREATE POLICY "Admins: Full access to formules"
ON formules
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM professeur_accounts
    WHERE user_id = auth.uid()
    AND (active_role = 'admin' OR role = 'admin')
  )
);

-- Prises en charge
CREATE POLICY "Admins: Full access to prises_en_charge"
ON prises_en_charge
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM professeur_accounts
    WHERE user_id = auth.uid()
    AND (active_role = 'admin' OR role = 'admin')
  )
);

-- Organisations
CREATE POLICY "Admins: Full access to organisations"
ON organisations
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM professeur_accounts
    WHERE user_id = auth.uid()
    AND (active_role = 'admin' OR role = 'admin')
  )
);

-- Cycles scolaires
CREATE POLICY "Admins: Full access to cycles_scolaires"
ON cycles_scolaires
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM professeur_accounts
    WHERE user_id = auth.uid()
    AND (active_role = 'admin' OR role = 'admin')
  )
);

-- 3. POLICIES POUR LES PROFESSEURS
-- ============================================
-- Les profs peuvent voir leurs élèves et gérer les présences

-- Classes (lecture seule)
CREATE POLICY "Profs: Read classes"
ON classes
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM professeur_accounts
    WHERE user_id = auth.uid()
    AND (active_role = 'professeur' OR role = 'professeur')
  )
);

-- Eleves (lecture seule)
CREATE POLICY "Profs: Read eleves"
ON eleves
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM professeur_accounts
    WHERE user_id = auth.uid()
    AND (active_role = 'professeur' OR role = 'professeur')
  )
);

-- Presences (gestion complète)
CREATE POLICY "Profs: Manage presences"
ON presences
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM professeur_accounts
    WHERE user_id = auth.uid()
    AND (active_role = 'professeur' OR role = 'professeur')
  )
);

-- Justifications (lecture)
CREATE POLICY "Profs: Read justifications"
ON justifications
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM professeur_accounts
    WHERE user_id = auth.uid()
    AND (active_role = 'professeur' OR role = 'professeur')
  )
);

-- Sessions cours (leurs sessions uniquement)
CREATE POLICY "Profs: Manage their sessions"
ON sessions_cours
FOR ALL
TO authenticated
USING (
  professeur_id IN (
    SELECT id FROM professeur_accounts
    WHERE user_id = auth.uid()
  )
);

-- 4. POLICIES POUR LES PARENTS
-- ============================================
-- Les parents peuvent voir uniquement leurs enfants

-- Eleves (leurs enfants uniquement)
CREATE POLICY "Parents: Read their children"
ON eleves
FOR SELECT
TO authenticated
USING (
  id IN (
    SELECT eleve_id FROM parents
    WHERE user_id = auth.uid()
  )
);

-- Presences (de leurs enfants)
CREATE POLICY "Parents: Read children presences"
ON presences
FOR SELECT
TO authenticated
USING (
  eleve_id IN (
    SELECT eleve_id FROM parents
    WHERE user_id = auth.uid()
  )
);

-- Justifications (créer et voir les leurs)
CREATE POLICY "Parents: Manage their justifications"
ON justifications
FOR ALL
TO authenticated
USING (
  eleve_id IN (
    SELECT eleve_id FROM parents
    WHERE user_id = auth.uid()
  )
);

-- Prises en charge (leurs enfants)
CREATE POLICY "Parents: Read children prises_en_charge"
ON prises_en_charge
FOR SELECT
TO authenticated
USING (
  eleve_id IN (
    SELECT eleve_id FROM parents
    WHERE user_id = auth.uid()
  )
);

-- 5. POLICIES PUBLIQUES (INSCRIPTION)
-- ============================================
-- Permettre l'inscription publique

CREATE POLICY "Public: Create inscriptions"
ON inscriptions
FOR INSERT
TO anon
WITH CHECK (true);

-- 6. VÉRIFICATION
-- ============================================
-- Afficher toutes les tables avec leur statut RLS

SELECT
  schemaname,
  tablename,
  CASE
    WHEN rowsecurity THEN '✅ RLS activé'
    ELSE '❌ RLS désactivé'
  END as status
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;
