-- =====================================================
-- Migration: Système de notifications push PWA
-- Date: 2026-01-06
-- Description: Table pour stocker les subscriptions Web Push (parents + admins)
-- =====================================================

-- Table pour stocker les subscriptions de notifications push
CREATE TABLE IF NOT EXISTS notification_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Lien vers auth.users (compatible parents ET admins)
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Données de subscription Web Push API
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,  -- Clé publique pour chiffrement
  auth TEXT NOT NULL,     -- Secret d'authentification

  -- Métadonnées
  device_info JSONB,      -- Ex: {userAgent, platform, appVersion}
  actif BOOLEAN DEFAULT true,

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  -- Contraintes
  CONSTRAINT unique_user_endpoint UNIQUE(user_id, endpoint)
);

-- Index pour performances
CREATE INDEX idx_notification_subscriptions_user_id ON notification_subscriptions(user_id);
CREATE INDEX idx_notification_subscriptions_actif ON notification_subscriptions(actif) WHERE actif = true;

-- Trigger pour updated_at
CREATE OR REPLACE FUNCTION update_notification_subscriptions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_notification_subscriptions_timestamp
  BEFORE UPDATE ON notification_subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION update_notification_subscriptions_updated_at();

-- =====================================================
-- RLS (Row Level Security)
-- =====================================================

ALTER TABLE notification_subscriptions ENABLE ROW LEVEL SECURITY;

-- Politique: Les utilisateurs peuvent lire leurs propres subscriptions
CREATE POLICY "Users can view their own subscriptions"
  ON notification_subscriptions
  FOR SELECT
  USING (auth.uid() = user_id);

-- Politique: Les utilisateurs peuvent créer leurs propres subscriptions
CREATE POLICY "Users can create their own subscriptions"
  ON notification_subscriptions
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Politique: Les utilisateurs peuvent modifier leurs propres subscriptions
CREATE POLICY "Users can update their own subscriptions"
  ON notification_subscriptions
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Politique: Les utilisateurs peuvent supprimer leurs propres subscriptions
CREATE POLICY "Users can delete their own subscriptions"
  ON notification_subscriptions
  FOR DELETE
  USING (auth.uid() = user_id);

-- =====================================================
-- Commentaires pour documentation
-- =====================================================

COMMENT ON TABLE notification_subscriptions IS 'Stocke les subscriptions Web Push pour notifications PWA (parents et admins)';
COMMENT ON COLUMN notification_subscriptions.user_id IS 'Référence auth.users - Compatible tous types utilisateurs';
COMMENT ON COLUMN notification_subscriptions.endpoint IS 'URL unique fournie par le navigateur pour envoyer les notifications';
COMMENT ON COLUMN notification_subscriptions.p256dh IS 'Clé publique pour chiffrement des messages (base64)';
COMMENT ON COLUMN notification_subscriptions.auth IS 'Secret d\'authentification pour vérification (base64)';
COMMENT ON COLUMN notification_subscriptions.device_info IS 'Métadonnées sur l\'appareil (userAgent, plateforme, etc.)';
