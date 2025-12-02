-- =====================================================
-- Migration: Mise à jour Barème Comportement
-- Date: 2025-12-02
-- Description: Remplacement complet des motifs avec le nouveau barème
-- =====================================================

-- 1. Supprimer tous les anciens motifs
DELETE FROM bareme_comportement;

-- 2. Insérer les nouveaux motifs (15 motifs spécifiques + catégorie Autres)
INSERT INTO bareme_comportement (motif, points_deduits, categorie, description, actif) VALUES
  -- -5 points
  ('Non-respect envers le professeur', 5, 'respect', 'Manque de respect ou insolence envers le professeur', true),
  ('Utilisation du téléphone pendant le cours', 5, 'discipline', 'Utilisation non autorisée du téléphone en classe', true),
  ('Non-respect envers un(e) camarade de classe', 5, 'respect', 'Manque de respect envers un autre élève', true),
  ('Mauvais comportement à l''extérieur, avant/après le cours', 5, 'discipline', 'Comportement inapproprié hors de la salle de classe', true),
  ('Bagarre', 5, 'discipline', 'Violence physique ou bagarre avec un autre élève', true),
  ('Bavardage', 5, 'discipline', 'Bavardage perturbant le cours', true),
  ('Absence non justifiée au sport sans dérogation', 5, 'ponctualite', 'Absence au cours de sport sans justification valide', true),

  -- -2 points
  ('Retard non justifié', 2, 'ponctualite', 'Arrivée en retard sans justification', true),
  ('Oubli du matériel ou de la tenue', 2, 'organisation', 'Oubli du matériel nécessaire ou de la tenue appropriée', true),
  ('Toilette', 2, 'hygiene', 'Sortie aux toilettes pendant le cours', true),
  ('Position d''assise en classe', 2, 'discipline', 'Position assise non conforme aux règles de la classe', true),
  ('Non-respect du matériel', 2, 'respect', 'Mauvaise utilisation ou dégradation du matériel', true),

  -- -1 point
  ('Sport avec dérogation du bureau', 1, 'organisation', 'Absence au sport avec dérogation officielle du bureau', true),
  ('Travail non fait', 1, 'travail', 'Devoirs ou travail scolaire non effectué', true),
  ('Ablution', 1, 'hygiene', 'Sortie pour effectuer les ablutions', true),

  -- Catégorie "Autres" - Points personnalisables par le professeur
  ('Autre (motif personnalisé)', 0, 'autres', 'Motif personnalisé défini par le professeur avec points variables', true)
ON CONFLICT (motif) DO NOTHING;

-- 3. Commentaire explicatif
COMMENT ON TABLE bareme_comportement IS 'Barème des déductions de points comportement - 15 motifs prédéfinis + catégorie Autres personnalisable';

-- Note: La catégorie "Autres" a 0 points par défaut car le professeur saisira le nombre de points lors de la déduction
