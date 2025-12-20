-- Migration: Correction politiques RLS sessions_cours pour multi-rôles
-- Date: 2024-12-20
-- Description: Mise à jour des politiques admin pour utiliser roles[] au lieu de role

-- =====================================================
-- Supprimer les anciennes politiques obsolètes
-- =====================================================

DROP POLICY IF EXISTS "Admins voient toutes les sessions" ON sessions_cours;
DROP POLICY IF EXISTS "Admins modifient toutes les sessions" ON sessions_cours;
DROP POLICY IF EXISTS "Admins suppriment les sessions" ON sessions_cours;

-- =====================================================
-- Recréer avec le système multi-rôles (roles[])
-- =====================================================

-- Admin voit tout
CREATE POLICY "Admins voient toutes les sessions"
    ON sessions_cours
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM professeur_accounts
            WHERE professeur_accounts.user_id = auth.uid()
            AND 'admin' = ANY(professeur_accounts.roles)
        )
    );

-- Admin peut tout modifier
CREATE POLICY "Admins modifient toutes les sessions"
    ON sessions_cours
    FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM professeur_accounts
            WHERE professeur_accounts.user_id = auth.uid()
            AND 'admin' = ANY(professeur_accounts.roles)
        )
    );

-- Admin peut supprimer
CREATE POLICY "Admins suppriment les sessions"
    ON sessions_cours
    FOR DELETE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM professeur_accounts
            WHERE professeur_accounts.user_id = auth.uid()
            AND 'admin' = ANY(professeur_accounts.roles)
        )
    );

-- =====================================================
-- Commentaires
-- =====================================================

COMMENT ON POLICY "Admins voient toutes les sessions" ON sessions_cours IS
    'Permet aux admins (roles[] contient admin) de voir toutes les sessions';
