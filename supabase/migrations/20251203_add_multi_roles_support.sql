-- Migration: Support multi-rôles pour les utilisateurs
-- Date: 2024-12-03
-- Description: Permet à un utilisateur d'avoir plusieurs rôles simultanément (admin+prof, prof+parent, etc.)

-- 1. Ajouter une colonne `roles` (array) pour stocker tous les rôles d'un utilisateur
-- On garde la colonne `role` existante comme rôle "actif" pour compatibilité
ALTER TABLE professeur_accounts
ADD COLUMN IF NOT EXISTS roles TEXT[] DEFAULT ARRAY[]::TEXT[];

-- 2. Ajouter une colonne `active_role` pour stocker le rôle actuellement utilisé
ALTER TABLE professeur_accounts
ADD COLUMN IF NOT EXISTS active_role TEXT DEFAULT NULL;

-- 3. Initialiser les données existantes : copier `role` dans `roles` et `active_role`
UPDATE professeur_accounts
SET
  roles = ARRAY[role]::TEXT[],
  active_role = role
WHERE roles = ARRAY[]::TEXT[] OR roles IS NULL;

-- 4. Créer une fonction pour obtenir tous les rôles d'un utilisateur
CREATE OR REPLACE FUNCTION get_user_roles()
RETURNS TEXT[] AS $$
DECLARE
  user_roles TEXT[];
BEGIN
  SELECT roles INTO user_roles
  FROM professeur_accounts
  WHERE user_id = auth.uid()
  AND actif = true
  LIMIT 1;

  RETURN COALESCE(user_roles, ARRAY[]::TEXT[]);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Créer une fonction pour obtenir le rôle actif d'un utilisateur
CREATE OR REPLACE FUNCTION get_active_role()
RETURNS TEXT AS $$
DECLARE
  user_active_role TEXT;
BEGIN
  SELECT active_role INTO user_active_role
  FROM professeur_accounts
  WHERE user_id = auth.uid()
  AND actif = true
  LIMIT 1;

  RETURN COALESCE(user_active_role, 'unauthorized');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. Modifier get_user_role() pour retourner le rôle actif au lieu du rôle principal
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS TEXT AS $$
DECLARE
  user_active_role TEXT;
BEGIN
  SELECT COALESCE(active_role, role) INTO user_active_role
  FROM professeur_accounts
  WHERE user_id = auth.uid()
  AND actif = true
  LIMIT 1;

  RETURN COALESCE(user_active_role, 'unauthorized');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 7. Créer une fonction pour vérifier si un utilisateur a un rôle spécifique
CREATE OR REPLACE FUNCTION user_has_role(required_role TEXT)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM professeur_accounts
    WHERE user_id = auth.uid()
    AND actif = true
    AND required_role = ANY(roles)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 8. Créer une fonction pour changer le rôle actif
CREATE OR REPLACE FUNCTION set_active_role(new_active_role TEXT)
RETURNS BOOLEAN AS $$
DECLARE
  user_roles TEXT[];
BEGIN
  -- Récupérer les rôles de l'utilisateur
  SELECT roles INTO user_roles
  FROM professeur_accounts
  WHERE user_id = auth.uid()
  AND actif = true;

  -- Vérifier que le nouveau rôle fait partie des rôles de l'utilisateur
  IF new_active_role = ANY(user_roles) THEN
    -- Mettre à jour le rôle actif
    UPDATE professeur_accounts
    SET
      active_role = new_active_role,
      updated_at = NOW()
    WHERE user_id = auth.uid()
    AND actif = true;

    RETURN TRUE;
  ELSE
    RETURN FALSE;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 9. Ajouter un commentaire pour expliquer la structure
COMMENT ON COLUMN professeur_accounts.roles IS 'Tous les rôles que l''utilisateur possède (array)';
COMMENT ON COLUMN professeur_accounts.active_role IS 'Le rôle actuellement actif pour la session';
COMMENT ON COLUMN professeur_accounts.role IS 'Rôle principal (gardé pour compatibilité, utilisé comme fallback)';
