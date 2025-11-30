-- Migration: Création table sessions_cours pour suivi heures professeurs
-- Date: 2024-11-30
-- Description: Permet de suivre les heures d'arrivée/départ des professeurs et calculer les statistiques

-- =====================================================
-- 1. Création de la table sessions_cours
-- =====================================================

CREATE TABLE IF NOT EXISTS sessions_cours (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Relations
    professeur_id UUID NOT NULL REFERENCES professeurs(id) ON DELETE CASCADE,
    classe_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,

    -- Date et horaires
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    heure_arrivee TIME NOT NULL,
    heure_depart TIME,

    -- Horaires prévus (copiés depuis classes)
    heure_prevue_debut TIME NOT NULL,
    heure_prevue_fin TIME NOT NULL,

    -- Statistiques calculées (en minutes)
    retard_minutes INTEGER GENERATED ALWAYS AS (
        CASE
            WHEN heure_arrivee > heure_prevue_debut THEN
                EXTRACT(EPOCH FROM (heure_arrivee - heure_prevue_debut)) / 60
            ELSE 0
        END
    ) STORED,

    depart_anticipe_minutes INTEGER GENERATED ALWAYS AS (
        CASE
            WHEN heure_depart IS NOT NULL AND heure_depart < heure_prevue_fin THEN
                EXTRACT(EPOCH FROM (heure_prevue_fin - heure_depart)) / 60
            ELSE 0
        END
    ) STORED,

    duree_effective_minutes INTEGER GENERATED ALWAYS AS (
        CASE
            WHEN heure_depart IS NOT NULL THEN
                EXTRACT(EPOCH FROM (heure_depart - heure_arrivee)) / 60
            ELSE NULL
        END
    ) STORED,

    duree_prevue_minutes INTEGER GENERATED ALWAYS AS (
        EXTRACT(EPOCH FROM (heure_prevue_fin - heure_prevue_debut)) / 60
    ) STORED,

    -- Notes optionnelles
    notes TEXT,

    -- Statut
    statut VARCHAR(20) DEFAULT 'en_cours' CHECK (statut IN ('en_cours', 'termine', 'annule')),

    -- Métadonnées
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index pour performances
CREATE INDEX idx_sessions_cours_professeur ON sessions_cours(professeur_id);
CREATE INDEX idx_sessions_cours_classe ON sessions_cours(classe_id);
CREATE INDEX idx_sessions_cours_date ON sessions_cours(date);
CREATE INDEX idx_sessions_cours_prof_date ON sessions_cours(professeur_id, date);

-- Index unique : un professeur ne peut avoir qu'une session par classe par jour
CREATE UNIQUE INDEX idx_sessions_cours_unique ON sessions_cours(professeur_id, classe_id, date)
WHERE statut != 'annule';

-- =====================================================
-- 2. Trigger pour updated_at
-- =====================================================

CREATE OR REPLACE FUNCTION update_sessions_cours_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER sessions_cours_updated_at
    BEFORE UPDATE ON sessions_cours
    FOR EACH ROW
    EXECUTE FUNCTION update_sessions_cours_updated_at();

-- =====================================================
-- 3. RLS Policies
-- =====================================================

ALTER TABLE sessions_cours ENABLE ROW LEVEL SECURITY;

-- Admin voit tout
CREATE POLICY "Admins voient toutes les sessions"
    ON sessions_cours
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM professeur_accounts
            WHERE professeur_accounts.user_id = auth.uid()
            AND professeur_accounts.role = 'admin'
        )
    );

-- Professeurs voient leurs propres sessions
CREATE POLICY "Professeurs voient leurs sessions"
    ON sessions_cours
    FOR SELECT
    TO authenticated
    USING (
        professeur_id IN (
            SELECT professeur_id FROM professeur_accounts
            WHERE user_id = auth.uid()
        )
    );

-- Professeurs peuvent créer leurs sessions
CREATE POLICY "Professeurs créent leurs sessions"
    ON sessions_cours
    FOR INSERT
    TO authenticated
    WITH CHECK (
        professeur_id IN (
            SELECT professeur_id FROM professeur_accounts
            WHERE user_id = auth.uid()
        )
    );

-- Professeurs peuvent modifier leurs sessions du jour
CREATE POLICY "Professeurs modifient leurs sessions"
    ON sessions_cours
    FOR UPDATE
    TO authenticated
    USING (
        professeur_id IN (
            SELECT professeur_id FROM professeur_accounts
            WHERE user_id = auth.uid()
        )
        AND date = CURRENT_DATE
    )
    WITH CHECK (
        professeur_id IN (
            SELECT professeur_id FROM professeur_accounts
            WHERE user_id = auth.uid()
        )
        AND date = CURRENT_DATE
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
            AND professeur_accounts.role = 'admin'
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
            AND professeur_accounts.role = 'admin'
        )
    );

-- =====================================================
-- 4. Fonction helper pour statistiques
-- =====================================================

CREATE OR REPLACE FUNCTION get_stats_sessions_professeur(
    p_professeur_id UUID,
    p_date_debut DATE DEFAULT NULL,
    p_date_fin DATE DEFAULT NULL
)
RETURNS TABLE(
    total_sessions BIGINT,
    sessions_terminees BIGINT,
    total_retard_minutes NUMERIC,
    total_depart_anticipe_minutes NUMERIC,
    moyenne_retard_minutes NUMERIC,
    moyenne_depart_anticipe_minutes NUMERIC,
    taux_ponctualite_arrivee NUMERIC,
    taux_ponctualite_depart NUMERIC,
    duree_moyenne_effective NUMERIC,
    duree_moyenne_prevue NUMERIC,
    taux_respect_duree NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        COUNT(*)::BIGINT as total_sessions,
        COUNT(*) FILTER (WHERE statut = 'termine')::BIGINT as sessions_terminees,
        COALESCE(SUM(retard_minutes), 0) as total_retard_minutes,
        COALESCE(SUM(depart_anticipe_minutes), 0) as total_depart_anticipe_minutes,
        COALESCE(AVG(retard_minutes), 0) as moyenne_retard_minutes,
        COALESCE(AVG(depart_anticipe_minutes), 0) as moyenne_depart_anticipe_minutes,
        ROUND(
            (COUNT(*) FILTER (WHERE retard_minutes = 0)::NUMERIC / NULLIF(COUNT(*), 0) * 100),
            2
        ) as taux_ponctualite_arrivee,
        ROUND(
            (COUNT(*) FILTER (WHERE depart_anticipe_minutes = 0 AND statut = 'termine')::NUMERIC /
             NULLIF(COUNT(*) FILTER (WHERE statut = 'termine'), 0) * 100),
            2
        ) as taux_ponctualite_depart,
        COALESCE(AVG(duree_effective_minutes), 0) as duree_moyenne_effective,
        COALESCE(AVG(duree_prevue_minutes), 0) as duree_moyenne_prevue,
        ROUND(
            (AVG(duree_effective_minutes) / NULLIF(AVG(duree_prevue_minutes), 0) * 100),
            2
        ) as taux_respect_duree
    FROM sessions_cours
    WHERE
        professeur_id = p_professeur_id
        AND (p_date_debut IS NULL OR date >= p_date_debut)
        AND (p_date_fin IS NULL OR date <= p_date_fin)
        AND statut != 'annule';
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- 5. Commentaires
-- =====================================================

COMMENT ON TABLE sessions_cours IS 'Suivi des heures d''arrivée et départ des professeurs pour chaque cours';
COMMENT ON COLUMN sessions_cours.retard_minutes IS 'Calculé automatiquement : minutes de retard par rapport à l''heure prévue';
COMMENT ON COLUMN sessions_cours.depart_anticipe_minutes IS 'Calculé automatiquement : minutes de départ anticipé';
COMMENT ON COLUMN sessions_cours.duree_effective_minutes IS 'Calculé automatiquement : durée réelle du cours en minutes';
COMMENT ON COLUMN sessions_cours.duree_prevue_minutes IS 'Calculé automatiquement : durée prévue du cours en minutes';
