-- Test RLS pour débugger pourquoi les élèves ne s'affichent pas

-- 1. Vérifier le user_id actuel
SELECT auth.uid() as current_user_id;

-- 2. Vérifier le compte professeur_accounts
SELECT id, user_id, role, active_role, roles, organisation_id
FROM professeur_accounts
WHERE user_id = auth.uid();

-- 3. Tester la fonction is_admin_or_admin_system()
SELECT is_admin_or_admin_system() as est_admin;

-- 4. Tester la fonction get_current_user_organisation_id()
SELECT get_current_user_organisation_id() as org_id;

-- 5. Compter les élèves SANS RLS (avec service role)
SELECT COUNT(*) as total_eleves_sans_rls FROM eleves WHERE actif = true;

-- 6. Compter les élèves AVEC RLS (avec user actuel)
SELECT COUNT(*) as total_eleves_avec_rls FROM eleves WHERE actif = true;

-- 7. Voir les élèves avec leur organisation
SELECT id, nom, prenom, organisation_id, actif
FROM eleves
WHERE actif = true
LIMIT 5;
