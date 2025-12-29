-- Migration: Simplifier les RLS pour élèves
-- Admin voit tout, Prof voit seulement ses élèves

-- Supprimer toutes les anciennes policies
DROP POLICY IF EXISTS "Admins can view students in their org" ON eleves;
DROP POLICY IF EXISTS "Professeurs can view students in their classes" ON eleves;
DROP POLICY IF EXISTS "Parents can view their children" ON eleves;

-- Policy pour Admin: voit TOUS les élèves de son organisation
CREATE POLICY "Admin voit tous les eleves de son org"
  ON eleves FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM professeur_accounts pa
      WHERE pa.user_id = auth.uid()
        AND (pa.active_role = 'admin' OR pa.role = 'admin')
        AND pa.organisation_id = eleves.organisation_id
    )
  );

-- Policy pour Prof: voit UNIQUEMENT les élèves de ses classes
CREATE POLICY "Prof voit ses eleves"
  ON eleves FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM affectations_profs_classes apc
      INNER JOIN professeur_accounts pa ON pa.professeur_id = apc.professeur_id
      WHERE pa.user_id = auth.uid()
        AND (pa.active_role = 'professeur' OR pa.role = 'professeur')
        AND apc.classe_id = eleves.classe_id
        AND apc.organisation_id = eleves.organisation_id
        AND apc.actif = true
    )
  );

-- Policy pour Parent: voit ses enfants
CREATE POLICY "Parent voit ses enfants"
  ON eleves FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM parent_eleves pe
      INNER JOIN professeur_accounts pa ON pa.id = pe.parent_account_id
      WHERE pa.user_id = auth.uid()
        AND pa.role = 'parent'
        AND pe.eleve_id = eleves.id
        AND pe.actif = true
    )
  );

COMMENT ON POLICY "Admin voit tous les eleves de son org" ON eleves
IS 'Les admins voient tous les élèves de leur organisation';

COMMENT ON POLICY "Prof voit ses eleves" ON eleves
IS 'Les professeurs voient uniquement les élèves de leurs classes affectées';

COMMENT ON POLICY "Parent voit ses enfants" ON eleves
IS 'Les parents voient uniquement leurs propres enfants';
