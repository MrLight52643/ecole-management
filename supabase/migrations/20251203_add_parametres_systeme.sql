-- Migration: Ajouter table parametres_systeme pour contrôle manuel admin
-- Date: 2024-12-03
-- Description: Permet à l'admin de contrôler manuellement les périodes d'inscription et autres paramètres

-- 1. Créer la table parametres_systeme
CREATE TABLE IF NOT EXISTS parametres_systeme (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cle TEXT UNIQUE NOT NULL,
  valeur TEXT NOT NULL,
  description TEXT,
  type_donnee TEXT DEFAULT 'text', -- text, boolean, number, date, json
  modifiable_par_admin BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Ajouter les paramètres initiaux
INSERT INTO parametres_systeme (cle, valeur, description, type_donnee) VALUES
  ('periode_inscription_active', 'false', 'Active/désactive la période de réinscription pour l''année suivante', 'boolean'),
  ('date_debut_reinscriptions', '2025-03-01', 'Date de début automatique des réinscriptions (si non contrôlé manuellement)', 'date'),
  ('date_fin_reinscriptions', '2025-08-31', 'Date de fin automatique des réinscriptions', 'date'),
  ('archivage_automatique_actif', 'false', 'Active/désactive l''archivage automatique des élèves non réinscrits', 'boolean')
ON CONFLICT (cle) DO NOTHING;

-- 3. Créer une table d'historique pour les actions manuelles
CREATE TABLE IF NOT EXISTS historique_actions_admin (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID NOT NULL,
  action_type TEXT NOT NULL, -- 'toggle_periode_inscription', 'marquer_reinscription', 'archiver_eleve', 'reactiver_eleve'
  action_cible TEXT, -- ID de l'élève ou nom du paramètre modifié
  details JSONB, -- Détails supplémentaires de l'action
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Index pour optimiser les requêtes
CREATE INDEX IF NOT EXISTS idx_historique_admin_user ON historique_actions_admin(admin_user_id);
CREATE INDEX IF NOT EXISTS idx_historique_action_type ON historique_actions_admin(action_type);
CREATE INDEX IF NOT EXISTS idx_historique_created_at ON historique_actions_admin(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_parametres_cle ON parametres_systeme(cle);

-- 5. Fonction pour récupérer un paramètre système
CREATE OR REPLACE FUNCTION get_parametre_systeme(p_cle TEXT)
RETURNS TEXT AS $$
DECLARE
  v_valeur TEXT;
BEGIN
  SELECT valeur INTO v_valeur
  FROM parametres_systeme
  WHERE cle = p_cle;

  RETURN v_valeur;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. Fonction pour mettre à jour un paramètre système
CREATE OR REPLACE FUNCTION update_parametre_systeme(
  p_cle TEXT,
  p_valeur TEXT,
  p_admin_user_id UUID DEFAULT NULL
)
RETURNS BOOLEAN AS $$
BEGIN
  -- Mettre à jour le paramètre
  UPDATE parametres_systeme
  SET
    valeur = p_valeur,
    updated_at = NOW()
  WHERE cle = p_cle;

  -- Enregistrer l'action dans l'historique si admin_user_id fourni
  IF p_admin_user_id IS NOT NULL THEN
    INSERT INTO historique_actions_admin (
      admin_user_id,
      action_type,
      action_cible,
      details
    ) VALUES (
      p_admin_user_id,
      'update_parametre',
      p_cle,
      jsonb_build_object('nouvelle_valeur', p_valeur)
    );
  END IF;

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 7. Fonction pour vérifier si période inscription est active
CREATE OR REPLACE FUNCTION is_periode_inscription_active()
RETURNS BOOLEAN AS $$
DECLARE
  v_active BOOLEAN;
  v_valeur TEXT;
BEGIN
  -- Récupérer la valeur du paramètre
  SELECT valeur INTO v_valeur
  FROM parametres_systeme
  WHERE cle = 'periode_inscription_active';

  -- Convertir en boolean
  v_active := (v_valeur = 'true');

  RETURN v_active;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 8. Ajouter des commentaires
COMMENT ON TABLE parametres_systeme IS 'Paramètres système configurables par l''admin';
COMMENT ON TABLE historique_actions_admin IS 'Historique de toutes les actions manuelles effectuées par les admins';
COMMENT ON COLUMN parametres_systeme.cle IS 'Identifiant unique du paramètre';
COMMENT ON COLUMN parametres_systeme.valeur IS 'Valeur du paramètre (stockée en text, à convertir selon type_donnee)';
COMMENT ON COLUMN parametres_systeme.type_donnee IS 'Type de données pour la validation et conversion';
COMMENT ON COLUMN historique_actions_admin.action_type IS 'Type d''action effectuée';
COMMENT ON COLUMN historique_actions_admin.details IS 'Détails de l''action en JSON';

-- 9. RLS Policies
ALTER TABLE parametres_systeme ENABLE ROW LEVEL SECURITY;
ALTER TABLE historique_actions_admin ENABLE ROW LEVEL SECURITY;

-- Admins peuvent tout voir et modifier
CREATE POLICY "Admins peuvent lire parametres_systeme"
  ON parametres_systeme FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts
      WHERE user_id = auth.uid()
      AND (role = 'admin' OR 'admin' = ANY(roles))
      AND actif = true
    )
  );

CREATE POLICY "Admins peuvent modifier parametres_systeme"
  ON parametres_systeme FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts
      WHERE user_id = auth.uid()
      AND (role = 'admin' OR 'admin' = ANY(roles))
      AND actif = true
    )
  );

CREATE POLICY "Admins peuvent lire historique"
  ON historique_actions_admin FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts
      WHERE user_id = auth.uid()
      AND (role = 'admin' OR 'admin' = ANY(roles))
      AND actif = true
    )
  );

CREATE POLICY "Admins peuvent ajouter dans historique"
  ON historique_actions_admin FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM professeur_accounts
      WHERE user_id = auth.uid()
      AND (role = 'admin' OR 'admin' = ANY(roles))
      AND actif = true
    )
  );
