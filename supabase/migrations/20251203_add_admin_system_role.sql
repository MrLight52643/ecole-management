-- Migration: Ajout du rôle admin_system
-- Date: 2024-12-03
-- Description: Ajoute le rôle "admin_system" (super admin) avec accès complet au système

-- 1. Modifier le CHECK constraint de la table professeur_accounts pour inclure admin_system
ALTER TABLE professeur_accounts
DROP CONSTRAINT IF EXISTS professeur_accounts_role_check;

ALTER TABLE professeur_accounts
ADD CONSTRAINT professeur_accounts_role_check
CHECK (role IN ('admin', 'professeur', 'parent', 'admin_system'));

-- 2. Créer une fonction helper pour vérifier si l'utilisateur est admin_system
CREATE OR REPLACE FUNCTION is_admin_system()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM professeur_accounts
    WHERE user_id = auth.uid()
    AND role = 'admin_system'
    AND actif = true
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Modifier get_user_role pour supporter admin_system
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS TEXT AS $$
DECLARE
  user_role TEXT;
BEGIN
  SELECT role INTO user_role
  FROM professeur_accounts
  WHERE user_id = auth.uid()
  AND actif = true
  LIMIT 1;

  RETURN COALESCE(user_role, 'unauthorized');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Ajouter des politiques RLS pour admin_system sur professeur_accounts
-- Admin_system peut tout voir et tout modifier
CREATE POLICY "admin_system_full_access_professeur_accounts"
ON professeur_accounts
FOR ALL
TO authenticated
USING (is_admin_system())
WITH CHECK (is_admin_system());

-- 5. Ajouter des politiques pour que admin_system puisse gérer auth.users (via service role)
-- Note: Les modifications d'auth.users nécessiteront l'utilisation du service role client côté serveur
