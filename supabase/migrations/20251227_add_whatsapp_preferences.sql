-- Migration: Ajout préférences WhatsApp pour père et mère
-- Date: 27 décembre 2025
-- Description: Ajoute les champs whatsapp_pere et whatsapp_maman pour gérer l'inclusion dans les groupes WhatsApp

-- =====================================================
-- 1. Ajouter les colonnes dans la table eleves
-- =====================================================
ALTER TABLE public.eleves
ADD COLUMN IF NOT EXISTS whatsapp_pere BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS whatsapp_maman BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN public.eleves.whatsapp_pere IS 'Inclure le numéro du père dans WhatsApp (au moins un des deux doit être true)';
COMMENT ON COLUMN public.eleves.whatsapp_maman IS 'Inclure le numéro de la mère dans WhatsApp (au moins un des deux doit être true)';

-- =====================================================
-- 2. Ajouter les colonnes dans la table inscriptions
-- =====================================================
ALTER TABLE public.inscriptions
ADD COLUMN IF NOT EXISTS whatsapp_pere BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS whatsapp_maman BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN public.inscriptions.whatsapp_pere IS 'Inclure le numéro du père dans WhatsApp (au moins un des deux doit être true)';
COMMENT ON COLUMN public.inscriptions.whatsapp_maman IS 'Inclure le numéro de la mère dans WhatsApp (au moins un des deux doit être true)';

-- =====================================================
-- 3. Mettre à jour les lignes existantes (par défaut: père = true)
-- =====================================================
UPDATE public.eleves
SET whatsapp_pere = true
WHERE whatsapp_pere = false AND whatsapp_maman = false;

UPDATE public.inscriptions
SET whatsapp_pere = true
WHERE whatsapp_pere = false AND whatsapp_maman = false;

-- =====================================================
-- 4. Ajouter contrainte CHECK pour s'assurer qu'au moins un est true
-- =====================================================
ALTER TABLE public.eleves
ADD CONSTRAINT eleves_whatsapp_at_least_one CHECK (whatsapp_pere = true OR whatsapp_maman = true);

ALTER TABLE public.inscriptions
ADD CONSTRAINT inscriptions_whatsapp_at_least_one CHECK (whatsapp_pere = true OR whatsapp_maman = true);

-- =====================================================
-- Fin de la migration
-- =====================================================
