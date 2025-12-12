-- Migration: Ajout du champ type_inscrit pour différencier inscriptions enfants/adultes
-- Date: 2025-12-11

-- Ajouter la colonne type_inscrit
ALTER TABLE inscriptions
ADD COLUMN IF NOT EXISTS type_inscrit VARCHAR(20) DEFAULT 'enfant' CHECK (type_inscrit IN ('enfant', 'adulte'));

-- Commentaire pour documentation
COMMENT ON COLUMN inscriptions.type_inscrit IS 'Type d''inscription: enfant (par défaut) ou adulte';

-- Mettre à jour les inscriptions existantes pour être sûr qu'elles ont la valeur par défaut
UPDATE inscriptions SET type_inscrit = 'enfant' WHERE type_inscrit IS NULL;
