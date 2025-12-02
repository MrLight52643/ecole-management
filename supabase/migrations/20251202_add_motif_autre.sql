-- Migration: Ajouter motif "Autre" pour déductions personnalisées
-- Date: 2025-12-02
-- Description: Permet au professeur de saisir un nombre de points personnalisé

INSERT INTO bareme_comportement (motif, points_deduits, categorie, description) VALUES
  ('Autre', 1, 'personnalise', 'Déduction personnalisée (points modifiables)')
ON CONFLICT (motif) DO NOTHING;

COMMENT ON COLUMN bareme_comportement.points_deduits IS 'Points par défaut (pour motif "Autre", le professeur peut modifier)';
