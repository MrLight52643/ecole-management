-- Migration: Ajout téléphone maman et adulte arabe
-- Date: 3 décembre 2025
-- Description: Ajoute les champs obligatoires telephone_maman et adulte_arabe

-- =====================================================
-- 1. Ajouter les colonnes dans la table eleves
-- =====================================================
ALTER TABLE public.eleves
ADD COLUMN IF NOT EXISTS telephone_maman TEXT,
ADD COLUMN IF NOT EXISTS adulte_arabe TEXT;

COMMENT ON COLUMN public.eleves.telephone_maman IS 'Numéro de téléphone de la maman (obligatoire)';
COMMENT ON COLUMN public.eleves.adulte_arabe IS 'Nom du tuteur/accompagnateur arabophone';

-- =====================================================
-- 2. Ajouter les colonnes dans la table inscriptions
-- =====================================================
ALTER TABLE public.inscriptions
ADD COLUMN IF NOT EXISTS telephone_maman TEXT,
ADD COLUMN IF NOT EXISTS adulte_arabe TEXT;

COMMENT ON COLUMN public.inscriptions.telephone_maman IS 'Numéro de téléphone de la maman (obligatoire)';
COMMENT ON COLUMN public.inscriptions.adulte_arabe IS 'Nom du tuteur/accompagnateur arabophone';

-- =====================================================
-- Fin de la migration
-- =====================================================
