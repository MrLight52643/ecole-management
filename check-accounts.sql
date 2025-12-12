-- Vérifier tous les user_roles
SELECT email, role, organisation_id 
FROM user_roles 
ORDER BY email, role;

-- Vérifier les professeurs actifs
SELECT email, nom, prenom, actif 
FROM professeurs 
WHERE actif = true;

-- Vérifier les parent_accounts
SELECT email, nom, prenom 
FROM parent_accounts;
