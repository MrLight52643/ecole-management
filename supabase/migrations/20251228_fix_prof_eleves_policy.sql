-- Migration: Corriger la policy RLS pour que les professeurs voient leurs élèves
-- Bug: la condition "eleves.id = eleves.id" était toujours vraie et ne filtrait rien

-- Supprimer l'ancienne policy
DROP POLICY IF EXISTS "Professeurs can view students in their classes" ON eleves;

-- Recréer avec la bonne condition
CREATE POLICY "Professeurs can view students in their classes"
  ON eleves FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM affectations_profs_classes apc
      INNER JOIN professeur_accounts pa ON pa.professeur_id = apc.professeur_id
      WHERE pa.user_id = auth.uid()
        AND apc.classe_id = eleves.classe_id  -- FIX: bonne comparaison
        AND apc.organisation_id = eleves.organisation_id
        AND apc.actif = true
    )
  );

COMMENT ON POLICY "Professeurs can view students in their classes" ON eleves
IS 'Les professeurs peuvent voir les élèves des classes qui leur sont affectées';
