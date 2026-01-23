


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "pg_graphql" WITH SCHEMA "graphql";






CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE TYPE "public"."statut_eleve" AS ENUM (
    'actif',
    'ancien_eleve'
);


ALTER TYPE "public"."statut_eleve" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."archiver_eleves_non_reinscrits"() RETURNS TABLE("nb_archivages" integer, "eleves_archives" json)
    LANGUAGE "plpgsql"
    AS $$
DECLARE
  eleves_a_archiver JSON;
  nb_eleves INTEGER;
BEGIN
  -- Récupérer les élèves actifs qui n'ont pas coché "réinscrit"
  SELECT json_agg(
    json_build_object(
      'id', e.id,
      'nom', e.nom,
      'prenom', e.prenom,
      'formule_inscription', e.formule_inscription
    )
  )
  INTO eleves_a_archiver
  FROM public.eleves e
  WHERE e.actif = true
    AND e.statut_eleve = 'actif'
    AND (e.reinscrit_annee_suivante = false OR e.reinscrit_annee_suivante IS NULL);

  -- Compter le nombre
  SELECT COUNT(*)::INTEGER
  INTO nb_eleves
  FROM public.eleves e
  WHERE e.actif = true
    AND e.statut_eleve = 'actif'
    AND (e.reinscrit_annee_suivante = false OR e.reinscrit_annee_suivante IS NULL);

  -- Passer les élèves en "ancien_eleve"
  UPDATE public.eleves
  SET 
    statut_eleve = 'ancien_eleve',
    actif = false,
    date_changement_statut = now(),
    note_changement_statut = 'Archivage automatique fin de cycle scolaire - Non réinscrit'
  WHERE actif = true
    AND statut_eleve = 'actif'
    AND (reinscrit_annee_suivante = false OR reinscrit_annee_suivante IS NULL);

  -- Retourner les résultats
  RETURN QUERY SELECT nb_eleves, eleves_a_archiver;
END;
$$;


ALTER FUNCTION "public"."archiver_eleves_non_reinscrits"() OWNER TO "postgres";


COMMENT ON FUNCTION "public"."archiver_eleves_non_reinscrits"() IS 'Fonction à exécuter fin août pour archiver automatiquement les élèves non réinscrits. Passe leur statut en "ancien_eleve" et les désactive.';



CREATE OR REPLACE FUNCTION "public"."auto_assign_org_from_classe"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  IF NEW.organisation_id IS NULL AND NEW.classe_id IS NOT NULL THEN
    SELECT organisation_id INTO NEW.organisation_id
    FROM classes WHERE id = NEW.classe_id;
  END IF;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."auto_assign_org_from_classe"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."auto_assign_org_from_eleve"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  IF NEW.organisation_id IS NULL AND NEW.eleve_id IS NOT NULL THEN
    SELECT organisation_id INTO NEW.organisation_id
    FROM eleves WHERE id = NEW.eleve_id;
  END IF;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."auto_assign_org_from_eleve"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."auto_assign_organisation"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  IF NEW.organisation_id IS NULL AND NEW.formule_inscription IS NOT NULL THEN
    NEW.organisation_id := get_organisation_id_from_type_cours(NEW.formule_inscription);
  END IF;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."auto_assign_organisation"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."calculer_solde_eleve"("p_eleve_id" "uuid", "p_date_debut_annee" "date" DEFAULT '2024-09-01'::"date") RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  v_total_deduit INTEGER;
BEGIN
  SELECT COALESCE(SUM(points_deduits), 0)
  INTO v_total_deduit
  FROM deductions_points
  WHERE eleve_id = p_eleve_id AND date_deduction >= p_date_debut_annee;
  RETURN GREATEST(0, 100 - v_total_deduit);
END;
$$;


ALTER FUNCTION "public"."calculer_solde_eleve"("p_eleve_id" "uuid", "p_date_debut_annee" "date") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."generer_punition_si_seuil_atteint"("p_eleve_id" "uuid", "p_solde_actuel" integer, "p_deduction_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
  v_type_punition VARCHAR(50);
  v_description TEXT;
BEGIN
  IF p_solde_actuel <= 40 THEN
    v_type_punition := 'grosse'; v_description := 'Exclusion temporaire (1 jour) + entretien avec les parents';
  ELSIF p_solde_actuel <= 60 THEN
    v_type_punition := 'grosse'; v_description := 'Recopier 200 fois "Je m''engage à respecter les règles"';
  ELSIF p_solde_actuel <= 80 THEN
    v_type_punition := 'petite'; v_description := 'Recopier 100 fois "Je dois me concentrer en cours"';
  ELSIF p_solde_actuel <= 90 THEN
    v_type_punition := 'petite'; v_description := 'Recopier 50 fois "Je respecte le silence en classe"';
  ELSE RETURN;
  END IF;
  INSERT INTO punitions (eleve_id, deduction_id, type_punition, seuil_atteint, description, statut)
  SELECT p_eleve_id, p_deduction_id, v_type_punition, p_solde_actuel, v_description, 'en_attente'
  WHERE NOT EXISTS (SELECT 1 FROM punitions WHERE eleve_id = p_eleve_id AND seuil_atteint = p_solde_actuel AND statut = 'en_attente' AND date_punition = CURRENT_DATE);
END;
$$;


ALTER FUNCTION "public"."generer_punition_si_seuil_atteint"("p_eleve_id" "uuid", "p_solde_actuel" integer, "p_deduction_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_active_role"() RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  user_active_role TEXT;
BEGIN
  SELECT active_role INTO user_active_role
  FROM professeur_accounts
  WHERE user_id = auth.uid()
  AND actif = true
  LIMIT 1;

  RETURN COALESCE(user_active_role, 'unauthorized');
END;
$$;


ALTER FUNCTION "public"."get_active_role"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_derniere_progression_eleve"("p_eleve_id" "uuid") RETURNS TABLE("sourate_debut_numero" integer, "sourate_debut_nom" character varying, "sourate_fin_numero" integer, "sourate_fin_nom" character varying, "dernier_verset_fin" integer)
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  RETURN QUERY
  SELECT
    r.sourate_debut_numero,
    r.sourate_debut_nom,
    r.sourate_fin_numero,
    r.sourate_fin_nom,
    r.verset_fin as dernier_verset_fin
  FROM recitations_coran r
  WHERE r.eleve_id = p_eleve_id
    AND r.note != 'a_refaire' -- Exclure les récitations à refaire
  ORDER BY r.date_recitation DESC, r.created_at DESC
  LIMIT 1;
END;
$$;


ALTER FUNCTION "public"."get_derniere_progression_eleve"("p_eleve_id" "uuid") OWNER TO "postgres";


COMMENT ON FUNCTION "public"."get_derniere_progression_eleve"("p_eleve_id" "uuid") IS 'Retourne la dernière progression validée d''un élève (sourate début + fin) pour suggérer la suite';



CREATE OR REPLACE FUNCTION "public"."get_organisation_id_from_type_cours"("type_cours" "text") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  org_id UUID;
BEGIN
  IF LOWER(type_cours) LIKE '%arabe%' THEN
    SELECT id INTO org_id FROM organisations WHERE nom = 'Filière Arabe' LIMIT 1;
  ELSE
    SELECT id INTO org_id FROM organisations WHERE nom = 'Filière Qoran' LIMIT 1;
  END IF;
  RETURN org_id;
END;
$$;


ALTER FUNCTION "public"."get_organisation_id_from_type_cours"("type_cours" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_parametre_systeme"("p_cle" "text") RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  v_valeur TEXT;
BEGIN
  SELECT valeur INTO v_valeur
  FROM parametres_systeme
  WHERE cle = p_cle;
  RETURN v_valeur;
END;
$$;


ALTER FUNCTION "public"."get_parametre_systeme"("p_cle" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_stats_sessions_professeur"("p_professeur_id" "uuid", "p_date_debut" "date" DEFAULT NULL::"date", "p_date_fin" "date" DEFAULT NULL::"date") RETURNS TABLE("total_sessions" bigint, "sessions_terminees" bigint, "total_retard_minutes" numeric, "total_depart_anticipe_minutes" numeric, "moyenne_retard_minutes" numeric, "moyenne_depart_anticipe_minutes" numeric, "taux_ponctualite_arrivee" numeric, "taux_ponctualite_depart" numeric, "duree_moyenne_effective" numeric, "duree_moyenne_prevue" numeric, "taux_respect_duree" numeric)
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    RETURN QUERY
    SELECT
        COUNT(*)::BIGINT as total_sessions,
        COUNT(*) FILTER (WHERE statut = 'termine')::BIGINT as sessions_terminees,
        COALESCE(SUM(retard_minutes), 0) as total_retard_minutes,
        COALESCE(SUM(depart_anticipe_minutes), 0) as total_depart_anticipe_minutes,
        COALESCE(AVG(retard_minutes), 0) as moyenne_retard_minutes,
        COALESCE(AVG(depart_anticipe_minutes), 0) as moyenne_depart_anticipe_minutes,
        ROUND(
            (COUNT(*) FILTER (WHERE retard_minutes = 0)::NUMERIC / NULLIF(COUNT(*), 0) * 100),
            2
        ) as taux_ponctualite_arrivee,
        ROUND(
            (COUNT(*) FILTER (WHERE depart_anticipe_minutes = 0 AND statut = 'termine')::NUMERIC /
             NULLIF(COUNT(*) FILTER (WHERE statut = 'termine'), 0) * 100),
            2
        ) as taux_ponctualite_depart,
        COALESCE(AVG(duree_effective_minutes), 0) as duree_moyenne_effective,
        COALESCE(AVG(duree_prevue_minutes), 0) as duree_moyenne_prevue,
        ROUND(
            (AVG(duree_effective_minutes) / NULLIF(AVG(duree_prevue_minutes), 0) * 100),
            2
        ) as taux_respect_duree
    FROM sessions_cours
    WHERE
        professeur_id = p_professeur_id
        AND (p_date_debut IS NULL OR date >= p_date_debut)
        AND (p_date_fin IS NULL OR date <= p_date_fin)
        AND statut != 'annule';
END;
$$;


ALTER FUNCTION "public"."get_stats_sessions_professeur"("p_professeur_id" "uuid", "p_date_debut" "date", "p_date_fin" "date") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_user_role"() RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  user_active_role TEXT;
BEGIN
  SELECT COALESCE(active_role, role) INTO user_active_role
  FROM professeur_accounts
  WHERE user_id = auth.uid()
  AND actif = true
  LIMIT 1;

  RETURN COALESCE(user_active_role, 'unauthorized');
END;
$$;


ALTER FUNCTION "public"."get_user_role"() OWNER TO "postgres";


COMMENT ON FUNCTION "public"."get_user_role"() IS 'Retourne le rôle de l''utilisateur connecté (SECURITY DEFINER pour éviter boucles RLS)';



CREATE OR REPLACE FUNCTION "public"."get_user_roles"() RETURNS "text"[]
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  user_roles TEXT[];
BEGIN
  SELECT roles INTO user_roles
  FROM professeur_accounts
  WHERE user_id = auth.uid()
  AND actif = true
  LIMIT 1;

  RETURN COALESCE(user_roles, ARRAY[]::TEXT[]);
END;
$$;


ALTER FUNCTION "public"."get_user_roles"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_periode_inscription_active"() RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  v_active BOOLEAN;
  v_valeur TEXT;
BEGIN
  SELECT valeur INTO v_valeur
  FROM parametres_systeme
  WHERE cle = 'periode_inscription_active';
  v_active := (v_valeur = 'true');
  RETURN v_active;
END;
$$;


ALTER FUNCTION "public"."is_periode_inscription_active"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."link_professeur_id"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  -- Si le compte a le rôle professeur ET professeur_id est NULL
  IF (NEW.role = 'professeur' OR 'professeur' = ANY(NEW.roles)) 
     AND NEW.professeur_id IS NULL THEN
    
    -- Rechercher le professeur dans la table professeurs via auth.users.email
    SELECT p.id INTO NEW.professeur_id
    FROM professeurs p
    INNER JOIN auth.users au ON au.email = p.email
    WHERE au.id = NEW.user_id;
    
    -- Log si trouvé
    IF NEW.professeur_id IS NOT NULL THEN
      RAISE NOTICE 'Auto-linked professeur_id: % for user_id: %', NEW.professeur_id, NEW.user_id;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."link_professeur_id"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."nettoyer_ancienne_photo_eleve"("p_eleve_id" "uuid", "p_nouvelle_photo_url" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  v_ancienne_photo_url TEXT;
  v_ancien_path TEXT;
BEGIN
  -- Récupérer l'ancienne photo
  SELECT photo_url INTO v_ancienne_photo_url
  FROM eleves
  WHERE id = p_eleve_id;

  -- Si une ancienne photo existe et est différente de la nouvelle
  IF v_ancienne_photo_url IS NOT NULL
     AND v_ancienne_photo_url != p_nouvelle_photo_url THEN

    -- Extraire le chemin depuis l'URL complète
    -- Format: https://.../storage/v1/object/public/photos-eleves/[path]
    v_ancien_path := regexp_replace(
      v_ancienne_photo_url,
      '^.*/photos-eleves/',
      ''
    );

    -- Supprimer l'ancien fichier du storage
    DELETE FROM storage.objects
    WHERE bucket_id = 'photos-eleves'
      AND name = v_ancien_path;

  END IF;
END;
$$;


ALTER FUNCTION "public"."nettoyer_ancienne_photo_eleve"("p_eleve_id" "uuid", "p_nouvelle_photo_url" "text") OWNER TO "postgres";


COMMENT ON FUNCTION "public"."nettoyer_ancienne_photo_eleve"("p_eleve_id" "uuid", "p_nouvelle_photo_url" "text") IS 'Supprime l''ancienne photo d''un élève du storage lors du remplacement';



CREATE OR REPLACE FUNCTION "public"."professeur_a_acces_classe"("p_classe_id" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_role TEXT;
  v_professeur_id UUID;
  v_has_access BOOLEAN;
BEGIN
  -- Récupérer le rôle de l'utilisateur
  SELECT role, professeur_id INTO v_role, v_professeur_id
  FROM professeur_accounts
  WHERE user_id = auth.uid() AND actif = true
  LIMIT 1;
  
  -- Si admin, accès total
  IF v_role = 'admin' THEN
    RETURN TRUE;
  END IF;
  
  -- Si pas de compte ou pas professeur, pas d'accès
  IF v_role IS NULL OR v_professeur_id IS NULL THEN
    RETURN FALSE;
  END IF;
  
  -- Vérifier si le professeur est affecté à cette classe
  SELECT EXISTS(
    SELECT 1
    FROM affectations_profs_classes
    WHERE professeur_id = v_professeur_id
      AND classe_id = p_classe_id
      AND actif = true
      AND date_fin IS NULL
  ) INTO v_has_access;
  
  RETURN v_has_access;
END;
$$;


ALTER FUNCTION "public"."professeur_a_acces_classe"("p_classe_id" "uuid") OWNER TO "postgres";


COMMENT ON FUNCTION "public"."professeur_a_acces_classe"("p_classe_id" "uuid") IS 'Vérifie si le professeur connecté a accès à une classe donnée (SECURITY DEFINER pour éviter boucles RLS)';



CREATE OR REPLACE FUNCTION "public"."reactiver_ancien_eleve"("p_eleve_id" "uuid", "p_note" "text" DEFAULT NULL::"text") RETURNS boolean
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  -- Réactiver l'élève
  UPDATE public.eleves
  SET 
    statut_eleve = 'actif',
    actif = true,
    reinscrit_annee_suivante = false,
    date_changement_statut = now(),
    note_changement_statut = COALESCE(p_note, 'Réactivation manuelle')
  WHERE id = p_eleve_id
    AND statut_eleve = 'ancien_eleve';

  RETURN FOUND;
END;
$$;


ALTER FUNCTION "public"."reactiver_ancien_eleve"("p_eleve_id" "uuid", "p_note" "text") OWNER TO "postgres";


COMMENT ON FUNCTION "public"."reactiver_ancien_eleve"("p_eleve_id" "uuid", "p_note" "text") IS 'Réactive un ancien élève en le passant en statut actif';



CREATE OR REPLACE FUNCTION "public"."reinitialiser_comportement_mensuel"() RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  v_mois_actuel TEXT;
BEGIN
  -- Obtenir le mois actuel au format YYYY-MM
  v_mois_actuel := TO_CHAR(CURRENT_DATE, 'YYYY-MM');

  -- Mettre à jour le solde dans `solde_points_eleves` et la date de reset dans `eleves`
  UPDATE solde_points_eleves spe
  SET points_actuels = 100
  FROM eleves e
  WHERE spe.eleve_id = e.id
    AND (e.comportement_dernier_reset_mois IS NULL OR e.comportement_dernier_reset_mois != v_mois_actuel);

  -- Mettre à jour uniquement la table eleves pour marquer le reset
  UPDATE eleves
  SET comportement_dernier_reset_mois = v_mois_actuel
  WHERE comportement_dernier_reset_mois IS NULL OR comportement_dernier_reset_mois != v_mois_actuel;

  RAISE NOTICE 'Comportement réinitialisé pour les élèves concernés.';
END;
$$;


ALTER FUNCTION "public"."reinitialiser_comportement_mensuel"() OWNER TO "postgres";


COMMENT ON FUNCTION "public"."reinitialiser_comportement_mensuel"() IS 'Réinitialise le solde de comportement de tous les élèves pour le nouveau mois en utilisant la table solde_points_eleves';



CREATE OR REPLACE FUNCTION "public"."reinitialiser_reinscriptions"() RETURNS integer
    LANGUAGE "plpgsql"
    AS $$
DECLARE
  nb_resets INTEGER;
BEGIN
  -- Réinitialiser tous les flags de réinscription pour la nouvelle année
  UPDATE public.eleves
  SET 
    reinscrit_annee_suivante = false
  WHERE statut_eleve = 'actif';

  GET DIAGNOSTICS nb_resets = ROW_COUNT;
  RETURN nb_resets;
END;
$$;


ALTER FUNCTION "public"."reinitialiser_reinscriptions"() OWNER TO "postgres";


COMMENT ON FUNCTION "public"."reinitialiser_reinscriptions"() IS 'Réinitialise tous les flags de réinscription pour la nouvelle année scolaire (à exécuter début septembre)';



CREATE OR REPLACE FUNCTION "public"."set_active_role"("new_active_role" "text") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  user_roles TEXT[];
BEGIN
  -- Récupérer les rôles de l'utilisateur
  SELECT roles INTO user_roles
  FROM professeur_accounts
  WHERE user_id = auth.uid()
  AND actif = true;

  -- Vérifier que le nouveau rôle fait partie des rôles de l'utilisateur
  IF new_active_role = ANY(user_roles) THEN
    -- Mettre à jour le rôle actif
    UPDATE professeur_accounts
    SET
      active_role = new_active_role,
      updated_at = NOW()
    WHERE user_id = auth.uid()
    AND actif = true;

    RETURN TRUE;
  ELSE
    RETURN FALSE;
  END IF;
END;
$$;


ALTER FUNCTION "public"."set_active_role"("new_active_role" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_devoirs_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_devoirs_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_evaluations_arabe_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_evaluations_arabe_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_notification_subscriptions_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_notification_subscriptions_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_parametre_systeme"("p_cle" "text", "p_valeur" "text", "p_admin_user_id" "uuid" DEFAULT NULL::"uuid") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  UPDATE parametres_systeme
  SET valeur = p_valeur, updated_at = NOW()
  WHERE cle = p_cle;
  IF p_admin_user_id IS NOT NULL THEN
    INSERT INTO historique_actions_admin (admin_user_id, action_type, action_cible, details)
    VALUES (p_admin_user_id, 'update_parametre', p_cle, jsonb_build_object('nouvelle_valeur', p_valeur));
  END IF;
  RETURN TRUE;
END;
$$;


ALTER FUNCTION "public"."update_parametre_systeme"("p_cle" "text", "p_valeur" "text", "p_admin_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_parent_eleves_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_parent_eleves_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_prises_en_charge_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_prises_en_charge_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_recitations_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_recitations_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_sessions_cours_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_sessions_cours_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_solde_apres_deduction"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
  v_nouveau_solde INTEGER;
  v_total_deduit INTEGER;
BEGIN
  v_nouveau_solde := calculer_solde_eleve(NEW.eleve_id);
  SELECT COALESCE(SUM(points_deduits), 0) INTO v_total_deduit FROM deductions_points WHERE eleve_id = NEW.eleve_id;
  INSERT INTO solde_points_eleves (eleve_id, points_actuels, total_deduit, derniere_deduction_date, updated_at)
  VALUES (NEW.eleve_id, v_nouveau_solde, v_total_deduit, NEW.date_deduction, now())
  ON CONFLICT (eleve_id) DO UPDATE SET points_actuels = v_nouveau_solde, total_deduit = v_total_deduit, derniere_deduction_date = NEW.date_deduction, updated_at = now();
  PERFORM generer_punition_si_seuil_atteint(NEW.eleve_id, v_nouveau_solde, NEW.id);
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_solde_apres_deduction"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_updated_at_column"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_updated_at_column"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."user_has_role"("required_role" "text") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM professeur_accounts
    WHERE user_id = auth.uid()
    AND actif = true
    AND required_role = ANY(roles)
  );
END;
$$;


ALTER FUNCTION "public"."user_has_role"("required_role" "text") OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."affectations_profs_classes" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "professeur_id" "uuid" NOT NULL,
    "classe_id" "uuid" NOT NULL,
    "date_debut" "date" DEFAULT CURRENT_DATE NOT NULL,
    "date_fin" "date",
    "actif" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "organisation_id" "uuid"
);


ALTER TABLE "public"."affectations_profs_classes" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."classes" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "nom" character varying(100) NOT NULL,
    "description" "text",
    "niveau" character varying(50),
    "capacite_max" integer DEFAULT 30,
    "jours_semaine" "text"[],
    "horaire_debut" time without time zone,
    "horaire_fin" time without time zone,
    "actif" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "organisation_id" "uuid",
    "horaires_par_jour" "jsonb" DEFAULT '{}'::"jsonb"
);


ALTER TABLE "public"."classes" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."deductions_points" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "eleve_id" "uuid" NOT NULL,
    "professeur_id" "uuid" NOT NULL,
    "classe_id" "uuid" NOT NULL,
    "motif_id" "uuid",
    "motif" character varying(200) NOT NULL,
    "points_deduits" integer NOT NULL,
    "remarque" "text",
    "date_deduction" "date" DEFAULT CURRENT_DATE NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "organisation_id" "uuid",
    "annee_scolaire" "text",
    "punition" "text",
    CONSTRAINT "deductions_points_points_deduits_check" CHECK ((("points_deduits" >= '-100'::integer) AND ("points_deduits" <= 100)))
);


ALTER TABLE "public"."deductions_points" OWNER TO "postgres";


COMMENT ON TABLE "public"."deductions_points" IS 'Historique des déductions/ajouts de points comportement. Points négatifs = ajouts admin.';



COMMENT ON COLUMN "public"."deductions_points"."motif_id" IS 'Référence au motif prédéfini (NULL si cause libre)';



COMMENT ON COLUMN "public"."deductions_points"."motif" IS 'Texte du motif (copié depuis motif prédéfini OU saisi librement)';



COMMENT ON COLUMN "public"."deductions_points"."points_deduits" IS 'Points déduits (positif) ou ajoutés (négatif). Ex: 5 = retirer 5 points, -10 = ajouter 10 points. Utilisé par admin pour ajustements manuels.';



COMMENT ON COLUMN "public"."deductions_points"."annee_scolaire" IS 'Année scolaire liée à cette déduction';



COMMENT ON COLUMN "public"."deductions_points"."punition" IS 'Punition optionnelle définie par le professeur/admin lors de la déduction';



CREATE TABLE IF NOT EXISTS "public"."devoirs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organisation_id" "uuid" NOT NULL,
    "titre" "text" NOT NULL,
    "description" "text",
    "note" "text",
    "deadline" timestamp with time zone,
    "eleve_id" "uuid",
    "classe_id" "uuid",
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "devoirs_assignation_check" CHECK (((("eleve_id" IS NOT NULL) AND ("classe_id" IS NULL)) OR (("eleve_id" IS NULL) AND ("classe_id" IS NOT NULL))))
);


ALTER TABLE "public"."devoirs" OWNER TO "postgres";


COMMENT ON TABLE "public"."devoirs" IS 'Devoirs assignés par admin/prof aux élèves ou classes';



COMMENT ON COLUMN "public"."devoirs"."note" IS 'Note/commentaire optionnel sur le devoir';



COMMENT ON COLUMN "public"."devoirs"."deadline" IS 'Date limite optionnelle';



COMMENT ON COLUMN "public"."devoirs"."eleve_id" IS 'Si assigné à un élève individuel';



COMMENT ON COLUMN "public"."devoirs"."classe_id" IS 'Si assigné à toute une classe';



CREATE TABLE IF NOT EXISTS "public"."devoirs_vus" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "devoir_id" "uuid" NOT NULL,
    "eleve_id" "uuid" NOT NULL,
    "parent_user_id" "uuid" NOT NULL,
    "vu_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."devoirs_vus" OWNER TO "postgres";


COMMENT ON TABLE "public"."devoirs_vus" IS 'Tracking des devoirs vus par les parents';



CREATE TABLE IF NOT EXISTS "public"."eleves" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "nom" character varying(100) NOT NULL,
    "prenom" character varying(100) NOT NULL,
    "date_naissance" "date" NOT NULL,
    "lieu_naissance" character varying(255),
    "sexe" character varying(10),
    "nom_tuteur" character varying(100) NOT NULL,
    "prenom_tuteur" character varying(100) NOT NULL,
    "telephone_tuteur" character varying(20) NOT NULL,
    "telephone_tuteur_2" character varying(20),
    "email_tuteur" character varying(255),
    "adresse" "text" NOT NULL,
    "code_postal" character varying(10),
    "ville" character varying(100),
    "situation_parents" character varying(50),
    "nombre_freres_soeurs" integer DEFAULT 0,
    "handicap" "text",
    "allergies" "text",
    "autorisation_sortie" boolean DEFAULT false,
    "autorisation_photo" boolean DEFAULT false,
    "formule_inscription" character varying(50) NOT NULL,
    "classe_id" "uuid",
    "actif" boolean DEFAULT true,
    "date_inscription" "date" DEFAULT CURRENT_DATE,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "statut_eleve" "public"."statut_eleve" DEFAULT 'actif'::"public"."statut_eleve",
    "reinscrit_annee_suivante" boolean DEFAULT false,
    "date_changement_statut" timestamp with time zone,
    "note_changement_statut" "text",
    "photo_url" "text",
    "besoin_prise_en_charge" boolean DEFAULT false NOT NULL,
    "comportement_dernier_reset_mois" "text" DEFAULT "to_char"((CURRENT_DATE)::timestamp with time zone, 'YYYY-MM'::"text"),
    "organisation_id" "uuid",
    "telephone_maman" character varying(20),
    "archived" boolean DEFAULT false,
    "annee_scolaire" "text",
    "assurance_url" "text",
    "whatsapp_pere" boolean DEFAULT false NOT NULL,
    "whatsapp_maman" boolean DEFAULT false NOT NULL,
    CONSTRAINT "eleves_formule_inscription_check" CHECK ((("formule_inscription")::"text" = ANY ((ARRAY['Coran Homme'::character varying, 'Coran Enfant'::character varying, 'Coran Femme Semaine'::character varying, 'Coran Femme Weekend'::character varying, 'Arabe Enfant'::character varying, 'Arabe Adulte'::character varying])::"text"[]))),
    CONSTRAINT "eleves_sexe_check" CHECK ((("sexe")::"text" = ANY ((ARRAY['M'::character varying, 'F'::character varying])::"text"[]))),
    CONSTRAINT "eleves_situation_parents_check" CHECK ((("situation_parents" IS NULL) OR (("situation_parents")::"text" = ANY ((ARRAY['Mariés'::character varying, 'Divorcés'::character varying, 'Veuf/Veuve'::character varying, 'Célibataire'::character varying, 'Autre'::character varying])::"text"[])))),
    CONSTRAINT "eleves_whatsapp_at_least_one" CHECK ((("whatsapp_pere" = true) OR ("whatsapp_maman" = true)))
);


ALTER TABLE "public"."eleves" OWNER TO "postgres";


COMMENT ON TABLE "public"."eleves" IS 'Table principale des élèves avec toutes leurs informations personnelles et scolaires';



COMMENT ON COLUMN "public"."eleves"."statut_eleve" IS 'Statut de l''élève: actif (inscrit) ou ancien_eleve (non réinscrit)';



COMMENT ON COLUMN "public"."eleves"."reinscrit_annee_suivante" IS 'Checkbox visible de mars à août: élève réinscrit pour l''année suivante';



COMMENT ON COLUMN "public"."eleves"."date_changement_statut" IS 'Date du dernier changement de statut (actif <-> ancien_eleve)';



COMMENT ON COLUMN "public"."eleves"."note_changement_statut" IS 'Note administrative sur le changement de statut';



COMMENT ON COLUMN "public"."eleves"."photo_url" IS 'URL de la photo de l''élève stockée dans Supabase Storage';



COMMENT ON COLUMN "public"."eleves"."besoin_prise_en_charge" IS 'Indique si l''élève nécessite une prise en charge par un parent volontaire (décision manuelle de l''admin)';



COMMENT ON COLUMN "public"."eleves"."comportement_dernier_reset_mois" IS 'Mois du dernier reset du comportement (format YYYY-MM)';



COMMENT ON COLUMN "public"."eleves"."archived" IS 'Indique si l''élève est archivé (ne peut pas être réactivé)';



COMMENT ON COLUMN "public"."eleves"."annee_scolaire" IS 'Année scolaire de l''archive (ex: 2024-2025)';



COMMENT ON COLUMN "public"."eleves"."assurance_url" IS 'URL du document d''assurance de l''élève';



COMMENT ON COLUMN "public"."eleves"."whatsapp_pere" IS 'Inclure le numéro du père dans WhatsApp (au moins un des deux doit être true)';



COMMENT ON COLUMN "public"."eleves"."whatsapp_maman" IS 'Inclure le numéro de la mère dans WhatsApp (au moins un des deux doit être true)';



CREATE TABLE IF NOT EXISTS "public"."evaluations_arabe" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "eleve_id" "uuid" NOT NULL,
    "classe_id" "uuid" NOT NULL,
    "professeur_id" "uuid" NOT NULL,
    "organisation_id" "uuid" NOT NULL,
    "date_evaluation" "date" DEFAULT CURRENT_DATE NOT NULL,
    "appreciation" character varying(50) NOT NULL,
    "commentaire" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "evaluations_arabe_appreciation_check" CHECK ((("appreciation")::"text" = ANY ((ARRAY['Excellent'::character varying, 'Très bien'::character varying, 'Bien'::character varying, 'Assez bien'::character varying, 'Passable'::character varying, 'Insuffisant'::character varying, 'Absent'::character varying])::"text"[])))
);


ALTER TABLE "public"."evaluations_arabe" OWNER TO "postgres";


COMMENT ON TABLE "public"."evaluations_arabe" IS 'Évaluations et notes pour la filière Arabe (appréciations + commentaires du professeur)';



CREATE TABLE IF NOT EXISTS "public"."historique_actions_admin" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "admin_user_id" "uuid" NOT NULL,
    "action_type" "text" NOT NULL,
    "action_cible" "text",
    "details" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."historique_actions_admin" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."inscriptions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "nom" character varying(100) NOT NULL,
    "prenom" character varying(100) NOT NULL,
    "date_naissance" "date" NOT NULL,
    "lieu_naissance" character varying(255),
    "sexe" character varying(10),
    "nom_tuteur" character varying(100) NOT NULL,
    "prenom_tuteur" character varying(100) NOT NULL,
    "telephone_tuteur" character varying(20) NOT NULL,
    "telephone_tuteur_2" character varying(20),
    "email_tuteur" character varying(255),
    "adresse" "text" NOT NULL,
    "code_postal" character varying(10),
    "ville" character varying(100),
    "situation_parents" character varying(50),
    "nombre_freres_soeurs" integer DEFAULT 0,
    "handicap" "text",
    "allergies" "text",
    "autorisation_sortie" boolean DEFAULT false,
    "autorisation_photo" boolean DEFAULT false,
    "formule_inscription" character varying(50) NOT NULL,
    "statut" character varying(30) DEFAULT 'en_attente'::character varying,
    "date_rdv" timestamp with time zone,
    "notes_admin" "text",
    "raison_refus" "text",
    "eleve_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "classe_id" "uuid",
    "photo_url" "text",
    "accepte_prise_en_charge" boolean DEFAULT false,
    "telephone_maman" character varying(20) NOT NULL,
    "adulte_arabe" character varying(200),
    "organisation_id" "uuid",
    "type_inscrit" character varying(20) DEFAULT 'enfant'::character varying,
    "assurance_url" "text",
    "whatsapp_pere" boolean DEFAULT false NOT NULL,
    "whatsapp_maman" boolean DEFAULT false NOT NULL,
    CONSTRAINT "inscriptions_formule_inscription_check" CHECK ((("formule_inscription")::"text" = ANY ((ARRAY['Coran Homme'::character varying, 'Coran Enfant'::character varying, 'Coran Femme Semaine'::character varying, 'Coran Femme Weekend'::character varying, 'Arabe Enfant'::character varying, 'Arabe Adulte'::character varying])::"text"[]))),
    CONSTRAINT "inscriptions_sexe_check" CHECK ((("sexe")::"text" = ANY ((ARRAY['M'::character varying, 'F'::character varying])::"text"[]))),
    CONSTRAINT "inscriptions_statut_check" CHECK ((("statut")::"text" = ANY ((ARRAY['en_attente'::character varying, 'contacte'::character varying, 'rdv_fixe'::character varying, 'valide'::character varying, 'refuse'::character varying])::"text"[]))),
    CONSTRAINT "inscriptions_type_inscrit_check" CHECK ((("type_inscrit")::"text" = ANY ((ARRAY['enfant'::character varying, 'adulte'::character varying])::"text"[]))),
    CONSTRAINT "inscriptions_whatsapp_at_least_one" CHECK ((("whatsapp_pere" = true) OR ("whatsapp_maman" = true)))
);


ALTER TABLE "public"."inscriptions" OWNER TO "postgres";


COMMENT ON TABLE "public"."inscriptions" IS 'Demandes d''inscription en attente de validation par l''administration';



COMMENT ON COLUMN "public"."inscriptions"."classe_id" IS 'Classe/groupe assigné lors de la validation de l''inscription (optionnel)';



COMMENT ON COLUMN "public"."inscriptions"."photo_url" IS 'URL temporaire de la photo uploadée lors de l''inscription';



COMMENT ON COLUMN "public"."inscriptions"."accepte_prise_en_charge" IS 'Indique si le parent accepte de prendre en charge un élève (demandé lors de l''inscription publique)';



COMMENT ON COLUMN "public"."inscriptions"."telephone_maman" IS 'Numéro de téléphone de la maman (obligatoire)';



COMMENT ON COLUMN "public"."inscriptions"."adulte_arabe" IS 'Nom de l''adulte arabophone (optionnel)';



COMMENT ON COLUMN "public"."inscriptions"."type_inscrit" IS 'Type d''inscription: enfant (par défaut) ou adulte';



COMMENT ON COLUMN "public"."inscriptions"."assurance_url" IS 'URL du document d''assurance (obligatoire à l''inscription)';



COMMENT ON COLUMN "public"."inscriptions"."whatsapp_pere" IS 'Inclure le numéro du père dans WhatsApp (au moins un des deux doit être true)';



COMMENT ON COLUMN "public"."inscriptions"."whatsapp_maman" IS 'Inclure le numéro de la mère dans WhatsApp (au moins un des deux doit être true)';



CREATE TABLE IF NOT EXISTS "public"."justifications" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "presence_id" "uuid" NOT NULL,
    "parent_account_id" "uuid" NOT NULL,
    "eleve_id" "uuid" NOT NULL,
    "motif" "text" NOT NULL,
    "pieces_jointes" "jsonb",
    "statut" character varying(50) DEFAULT 'en_attente'::character varying,
    "date_demande" timestamp with time zone DEFAULT "now"(),
    "date_traitement" timestamp with time zone,
    "valideur_id" "uuid",
    "note_valideur" "text",
    "raison_refus" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "organisation_id" "uuid",
    CONSTRAINT "justifications_statut_check" CHECK ((("statut")::"text" = ANY ((ARRAY['en_attente'::character varying, 'valide'::character varying, 'refuse'::character varying])::"text"[])))
);


ALTER TABLE "public"."justifications" OWNER TO "postgres";


COMMENT ON TABLE "public"."justifications" IS 'Demandes de justification d''absence soumises par les parents, validées par admin/prof.';



COMMENT ON COLUMN "public"."justifications"."pieces_jointes" IS 'URLs des pièces jointes stockées dans Supabase Storage (JSON array)';



COMMENT ON COLUMN "public"."justifications"."statut" IS 'État de la demande: en_attente, valide, refuse';



CREATE TABLE IF NOT EXISTS "public"."messages" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organisation_id" "uuid" NOT NULL,
    "expediteur_account_id" "uuid" NOT NULL,
    "destinataire_account_id" "uuid",
    "eleve_id" "uuid",
    "classe_id" "uuid",
    "sujet" character varying(255) NOT NULL,
    "contenu" "text" NOT NULL,
    "lu" boolean DEFAULT false,
    "date_lecture" timestamp with time zone,
    "parent_message_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."messages" OWNER TO "postgres";


COMMENT ON TABLE "public"."messages" IS 'Messages entre parents, professeurs et administrateurs';



COMMENT ON COLUMN "public"."messages"."parent_message_id" IS 'ID du message parent pour les réponses (fil de discussion)';



CREATE TABLE IF NOT EXISTS "public"."motifs_comportement" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "motif" character varying(200) NOT NULL,
    "points_deduits" integer NOT NULL,
    "categorie" character varying(50),
    "description" "text",
    "actif" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "organisation_id" "uuid",
    CONSTRAINT "bareme_comportement_points_deduits_check" CHECK (("points_deduits" >= 0))
);


ALTER TABLE "public"."motifs_comportement" OWNER TO "postgres";


COMMENT ON TABLE "public"."motifs_comportement" IS 'Motifs prédéfinis créés par les admins pour déductions de points';



COMMENT ON COLUMN "public"."motifs_comportement"."points_deduits" IS 'Points par défaut (pour motif "Autre", le professeur peut modifier)';



CREATE TABLE IF NOT EXISTS "public"."notes_admin_eleves" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "eleve_id" "uuid" NOT NULL,
    "admin_account_id" "uuid" NOT NULL,
    "organisation_id" "uuid",
    "contenu" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."notes_admin_eleves" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."notification_subscriptions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "endpoint" "text" NOT NULL,
    "p256dh" "text" NOT NULL,
    "auth" "text" NOT NULL,
    "device_info" "jsonb",
    "actif" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."notification_subscriptions" OWNER TO "postgres";


COMMENT ON TABLE "public"."notification_subscriptions" IS 'Stocke les subscriptions Web Push pour notifications PWA (parents et admins)';



COMMENT ON COLUMN "public"."notification_subscriptions"."user_id" IS 'Référence auth.users - Compatible tous types utilisateurs';



COMMENT ON COLUMN "public"."notification_subscriptions"."endpoint" IS 'URL unique fournie par le navigateur pour envoyer les notifications';



COMMENT ON COLUMN "public"."notification_subscriptions"."p256dh" IS 'Clé publique pour chiffrement des messages (base64)';



COMMENT ON COLUMN "public"."notification_subscriptions"."auth" IS 'Secret d''authentification pour vérification (base64)';



COMMENT ON COLUMN "public"."notification_subscriptions"."device_info" IS 'Métadonnées sur l''appareil (userAgent, plateforme, etc.)';



CREATE TABLE IF NOT EXISTS "public"."organisations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "nom" "text" NOT NULL,
    "description" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "inscriptions_ouvertes" boolean DEFAULT false
);


ALTER TABLE "public"."organisations" OWNER TO "postgres";


COMMENT ON COLUMN "public"."organisations"."inscriptions_ouvertes" IS 'Indique si les inscriptions sont ouvertes pour cette organisation';



CREATE TABLE IF NOT EXISTS "public"."parametres_systeme" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "cle" "text" NOT NULL,
    "valeur" "text" NOT NULL,
    "description" "text",
    "type_donnee" "text" DEFAULT 'text'::"text",
    "modifiable_par_admin" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."parametres_systeme" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."parent_eleves" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "parent_account_id" "uuid" NOT NULL,
    "eleve_id" "uuid" NOT NULL,
    "relation" character varying(50),
    "contact_principal" boolean DEFAULT false,
    "actif" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "organisation_id" "uuid"
);


ALTER TABLE "public"."parent_eleves" OWNER TO "postgres";


COMMENT ON TABLE "public"."parent_eleves" IS 'Liaison Many-to-Many entre comptes parents et élèves. Un parent peut avoir plusieurs enfants.';



COMMENT ON COLUMN "public"."parent_eleves"."relation" IS 'Type de relation: pere, mere, tuteur_legal, autre';



COMMENT ON COLUMN "public"."parent_eleves"."contact_principal" IS 'Indique si ce parent est le contact prioritaire pour notifications';



CREATE TABLE IF NOT EXISTS "public"."points_comportement" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "eleve_id" "uuid" NOT NULL,
    "professeur_id" "uuid",
    "points" integer NOT NULL,
    "motif" "text" NOT NULL,
    "type" character varying(20),
    "date" "date" DEFAULT CURRENT_DATE,
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "points_comportement_type_check" CHECK ((("type")::"text" = ANY ((ARRAY['positif'::character varying, 'negatif'::character varying])::"text"[])))
);


ALTER TABLE "public"."points_comportement" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."presences" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "eleve_id" "uuid" NOT NULL,
    "classe_id" "uuid" NOT NULL,
    "professeur_id" "uuid",
    "date" "date" DEFAULT CURRENT_DATE NOT NULL,
    "statut" character varying(20) NOT NULL,
    "justifie" boolean DEFAULT false,
    "motif_justification" "text",
    "date_justification" timestamp with time zone,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "duree_retard" integer,
    "organisation_id" "uuid",
    "annee_scolaire" "text",
    CONSTRAINT "presences_statut_check" CHECK ((("statut")::"text" = ANY ((ARRAY['present'::character varying, 'absent'::character varying, 'retard'::character varying])::"text"[])))
);


ALTER TABLE "public"."presences" OWNER TO "postgres";


COMMENT ON TABLE "public"."presences" IS 'Enregistrement quotidien des présences, absences et retards des élèves';



COMMENT ON COLUMN "public"."presences"."duree_retard" IS 'Durée du retard en minutes (NULL si statut != retard)';



COMMENT ON COLUMN "public"."presences"."annee_scolaire" IS 'Année scolaire liée à cette présence';



CREATE TABLE IF NOT EXISTS "public"."prises_en_charge" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "parent_responsable_id" "uuid",
    "eleve_id" "uuid" NOT NULL,
    "statut" character varying(50) DEFAULT 'en_attente'::character varying NOT NULL,
    "date_demande" timestamp with time zone DEFAULT "now"() NOT NULL,
    "date_reponse" timestamp with time zone,
    "date_fin" timestamp with time zone,
    "note_admin" "text",
    "note_parent" "text",
    "actif" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "parent_eleve_id" "uuid",
    "organisation_id" "uuid",
    CONSTRAINT "prises_en_charge_statut_check" CHECK ((("statut")::"text" = ANY ((ARRAY['en_attente'::character varying, 'accepte'::character varying, 'refuse'::character varying, 'termine'::character varying])::"text"[])))
);


ALTER TABLE "public"."prises_en_charge" OWNER TO "postgres";


COMMENT ON TABLE "public"."prises_en_charge" IS 'Gestion des prises en charge d''élèves par des parents non biologiques';



COMMENT ON COLUMN "public"."prises_en_charge"."parent_responsable_id" IS 'Ancien système - sera remplacé par parent_eleve_id';



COMMENT ON COLUMN "public"."prises_en_charge"."eleve_id" IS 'Élève pris en charge';



COMMENT ON COLUMN "public"."prises_en_charge"."statut" IS 'État: en_attente (admin a assigné), accepte, refuse, termine';



COMMENT ON COLUMN "public"."prises_en_charge"."actif" IS 'Pour éviter les doublons de prises en charge actives';



COMMENT ON COLUMN "public"."prises_en_charge"."parent_eleve_id" IS 'ID de l''élève dont le parent prend en charge financièrement l''élève principal';



CREATE TABLE IF NOT EXISTS "public"."professeur_accounts" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "professeur_id" "uuid",
    "role" character varying(20) DEFAULT 'professeur'::character varying NOT NULL,
    "actif" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "accepte_prise_en_charge" boolean DEFAULT false,
    "roles" "text"[] DEFAULT ARRAY[]::"text"[],
    "active_role" "text",
    "organisation_id" "uuid",
    CONSTRAINT "professeur_accounts_role_check" CHECK ((("role")::"text" = ANY ((ARRAY['admin'::character varying, 'professeur'::character varying, 'parent'::character varying, 'admin_system'::character varying])::"text"[])))
);


ALTER TABLE "public"."professeur_accounts" OWNER TO "postgres";


COMMENT ON TABLE "public"."professeur_accounts" IS 'Lie les comptes auth.users aux professeurs et gère les rôles (admin/professeur/parent)';



COMMENT ON COLUMN "public"."professeur_accounts"."professeur_id" IS 'Référence au professeur. NULL pour les admins qui ne sont pas professeurs.';



COMMENT ON COLUMN "public"."professeur_accounts"."role" IS 'Rôle utilisateur: admin, professeur, ou parent';



COMMENT ON COLUMN "public"."professeur_accounts"."actif" IS 'Compte actif ou désactivé';



COMMENT ON COLUMN "public"."professeur_accounts"."accepte_prise_en_charge" IS 'Parent accepte de prendre en charge des élèves non biologiques';



CREATE TABLE IF NOT EXISTS "public"."professeurs" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "nom" character varying(100) NOT NULL,
    "prenom" character varying(100) NOT NULL,
    "email" character varying(255) NOT NULL,
    "telephone" character varying(20),
    "actif" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "organisation_id" "uuid"
);


ALTER TABLE "public"."professeurs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."punitions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "eleve_id" "uuid" NOT NULL,
    "deduction_id" "uuid",
    "type_punition" character varying(50) NOT NULL,
    "seuil_atteint" integer NOT NULL,
    "description" "text" NOT NULL,
    "statut" character varying(20) DEFAULT 'en_attente'::character varying,
    "date_punition" "date" DEFAULT CURRENT_DATE NOT NULL,
    "date_execution" "date",
    "note_execution" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "organisation_id" "uuid",
    "annee_scolaire" "text",
    CONSTRAINT "punitions_statut_check" CHECK ((("statut")::"text" = ANY ((ARRAY['en_attente'::character varying, 'effectuee'::character varying, 'annulee'::character varying])::"text"[])))
);


ALTER TABLE "public"."punitions" OWNER TO "postgres";


COMMENT ON TABLE "public"."punitions" IS 'Table historique - Punitions manuelles uniquement (générées via deductions_points.punition)';



COMMENT ON COLUMN "public"."punitions"."annee_scolaire" IS 'Année scolaire liée à cette punition';



CREATE TABLE IF NOT EXISTS "public"."recitations_coran" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "eleve_id" "uuid" NOT NULL,
    "professeur_id" "uuid" NOT NULL,
    "classe_id" "uuid" NOT NULL,
    "sourate_debut_numero" integer NOT NULL,
    "sourate_debut_nom" character varying(100) NOT NULL,
    "verset_debut" integer NOT NULL,
    "verset_fin" integer NOT NULL,
    "note" character varying(20) NOT NULL,
    "remarque" "text",
    "date_recitation" "date" DEFAULT CURRENT_DATE NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "organisation_id" "uuid",
    "annee_scolaire" "text",
    "sourate_fin_numero" integer NOT NULL,
    "sourate_fin_nom" character varying(100) NOT NULL,
    CONSTRAINT "recitations_coran_check" CHECK (("verset_fin" >= "verset_debut")),
    CONSTRAINT "recitations_coran_note_check" CHECK ((("note")::"text" = ANY ((ARRAY['a_refaire'::character varying, 'assez_bien'::character varying, 'bien'::character varying, 'tres_bien'::character varying, 'excellent'::character varying])::"text"[]))),
    CONSTRAINT "recitations_coran_sourate_fin_numero_check" CHECK ((("sourate_fin_numero" >= 1) AND ("sourate_fin_numero" <= 114))),
    CONSTRAINT "recitations_coran_sourate_numero_check" CHECK ((("sourate_debut_numero" >= 1) AND ("sourate_debut_numero" <= 114))),
    CONSTRAINT "recitations_coran_verset_debut_check" CHECK (("verset_debut" >= 1)),
    CONSTRAINT "recitations_sourate_plage_valide" CHECK (("sourate_fin_numero" >= "sourate_debut_numero")),
    CONSTRAINT "recitations_versets_meme_sourate_valides" CHECK (((("sourate_debut_numero" = "sourate_fin_numero") AND ("verset_fin" >= "verset_debut")) OR ("sourate_debut_numero" < "sourate_fin_numero")))
);


ALTER TABLE "public"."recitations_coran" OWNER TO "postgres";


COMMENT ON TABLE "public"."recitations_coran" IS 'Enregistrements des récitations du Coran par les élèves';



COMMENT ON COLUMN "public"."recitations_coran"."sourate_debut_numero" IS 'Numéro de la sourate de début (1-114)';



COMMENT ON COLUMN "public"."recitations_coran"."sourate_debut_nom" IS 'Nom de la sourate de début (ex: "Al-Fatiha")';



COMMENT ON COLUMN "public"."recitations_coran"."verset_debut" IS 'Verset de début dans la sourate de début';



COMMENT ON COLUMN "public"."recitations_coran"."verset_fin" IS 'Verset de fin dans la sourate de fin';



COMMENT ON COLUMN "public"."recitations_coran"."note" IS 'a_refaire | assez_bien | bien | tres_bien | excellent';



COMMENT ON COLUMN "public"."recitations_coran"."annee_scolaire" IS 'Année scolaire liée à cette récitation';



COMMENT ON COLUMN "public"."recitations_coran"."sourate_fin_numero" IS 'Numéro de la sourate de fin (1-114). Égal à sourate_debut_numero si une seule sourate';



COMMENT ON COLUMN "public"."recitations_coran"."sourate_fin_nom" IS 'Nom de la sourate de fin';



CREATE TABLE IF NOT EXISTS "public"."sessions_cours" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "professeur_id" "uuid" NOT NULL,
    "classe_id" "uuid" NOT NULL,
    "date" "date" DEFAULT CURRENT_DATE NOT NULL,
    "heure_arrivee" time without time zone NOT NULL,
    "heure_depart" time without time zone,
    "heure_prevue_debut" time without time zone NOT NULL,
    "heure_prevue_fin" time without time zone NOT NULL,
    "retard_minutes" integer GENERATED ALWAYS AS (
CASE
    WHEN ("heure_arrivee" > "heure_prevue_debut") THEN (EXTRACT(epoch FROM ("heure_arrivee" - "heure_prevue_debut")) / (60)::numeric)
    ELSE (0)::numeric
END) STORED,
    "depart_anticipe_minutes" integer GENERATED ALWAYS AS (
CASE
    WHEN (("heure_depart" IS NOT NULL) AND ("heure_depart" < "heure_prevue_fin")) THEN (EXTRACT(epoch FROM ("heure_prevue_fin" - "heure_depart")) / (60)::numeric)
    ELSE (0)::numeric
END) STORED,
    "duree_effective_minutes" integer GENERATED ALWAYS AS (
CASE
    WHEN ("heure_depart" IS NOT NULL) THEN (EXTRACT(epoch FROM ("heure_depart" - "heure_arrivee")) / (60)::numeric)
    ELSE NULL::numeric
END) STORED,
    "duree_prevue_minutes" integer GENERATED ALWAYS AS ((EXTRACT(epoch FROM ("heure_prevue_fin" - "heure_prevue_debut")) / (60)::numeric)) STORED,
    "notes" "text",
    "statut" character varying(20) DEFAULT 'en_cours'::character varying,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "organisation_id" "uuid",
    CONSTRAINT "sessions_cours_statut_check" CHECK ((("statut")::"text" = ANY ((ARRAY['en_cours'::character varying, 'termine'::character varying, 'annule'::character varying])::"text"[])))
);


ALTER TABLE "public"."sessions_cours" OWNER TO "postgres";


COMMENT ON TABLE "public"."sessions_cours" IS 'Suivi des heures d''arrivée et départ des professeurs pour chaque cours';



COMMENT ON COLUMN "public"."sessions_cours"."retard_minutes" IS 'Calculé automatiquement : minutes de retard par rapport à l''heure prévue';



COMMENT ON COLUMN "public"."sessions_cours"."depart_anticipe_minutes" IS 'Calculé automatiquement : minutes de départ anticipé';



COMMENT ON COLUMN "public"."sessions_cours"."duree_effective_minutes" IS 'Calculé automatiquement : durée réelle du cours en minutes';



COMMENT ON COLUMN "public"."sessions_cours"."duree_prevue_minutes" IS 'Calculé automatiquement : durée prévue du cours en minutes';



CREATE TABLE IF NOT EXISTS "public"."solde_points_eleves" (
    "eleve_id" "uuid" NOT NULL,
    "points_actuels" integer DEFAULT 100 NOT NULL,
    "total_deduit" integer DEFAULT 0 NOT NULL,
    "derniere_deduction_date" "date",
    "derniere_reinitialisation_date" "date",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "organisation_id" "uuid",
    CONSTRAINT "solde_points_eleves_points_actuels_check" CHECK ((("points_actuels" >= 0) AND ("points_actuels" <= 100)))
);


ALTER TABLE "public"."solde_points_eleves" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."v_anciens_eleves" AS
 SELECT "e"."id",
    "e"."nom",
    "e"."prenom",
    "e"."date_naissance",
    "e"."lieu_naissance",
    "e"."sexe",
    "e"."nom_tuteur",
    "e"."prenom_tuteur",
    "e"."telephone_tuteur",
    "e"."telephone_tuteur_2",
    "e"."email_tuteur",
    "e"."adresse",
    "e"."code_postal",
    "e"."ville",
    "e"."situation_parents",
    "e"."nombre_freres_soeurs",
    "e"."handicap",
    "e"."allergies",
    "e"."autorisation_sortie",
    "e"."autorisation_photo",
    "e"."formule_inscription",
    "e"."classe_id",
    "e"."actif",
    "e"."date_inscription",
    "e"."created_at",
    "e"."updated_at",
    "e"."statut_eleve",
    "e"."reinscrit_annee_suivante",
    "e"."date_changement_statut",
    "e"."note_changement_statut",
    "c"."nom" AS "classe_nom",
    "c"."niveau" AS "classe_niveau"
   FROM ("public"."eleves" "e"
     LEFT JOIN "public"."classes" "c" ON (("c"."id" = "e"."classe_id")))
  WHERE ("e"."statut_eleve" = 'ancien_eleve'::"public"."statut_eleve")
  ORDER BY "e"."date_changement_statut" DESC NULLS LAST, "e"."nom", "e"."prenom";


ALTER VIEW "public"."v_anciens_eleves" OWNER TO "postgres";


COMMENT ON VIEW "public"."v_anciens_eleves" IS 'Vue listant tous les anciens élèves avec leur dernière classe';



CREATE OR REPLACE VIEW "public"."v_eleves_a_reinscrire" AS
 SELECT "e"."id",
    "e"."nom",
    "e"."prenom",
    "e"."formule_inscription",
    "e"."reinscrit_annee_suivante",
    "c"."nom" AS "classe_nom"
   FROM ("public"."eleves" "e"
     LEFT JOIN "public"."classes" "c" ON (("c"."id" = "e"."classe_id")))
  WHERE (("e"."statut_eleve" = 'actif'::"public"."statut_eleve") AND ("e"."actif" = true))
  ORDER BY "e"."reinscrit_annee_suivante", "e"."nom", "e"."prenom";


ALTER VIEW "public"."v_eleves_a_reinscrire" OWNER TO "postgres";


COMMENT ON VIEW "public"."v_eleves_a_reinscrire" IS 'Vue listant les élèves actifs et leur statut de réinscription (utile de mars à août)';



ALTER TABLE ONLY "public"."affectations_profs_classes"
    ADD CONSTRAINT "affectations_profs_classes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."affectations_profs_classes"
    ADD CONSTRAINT "affectations_profs_classes_professeur_id_classe_id_date_deb_key" UNIQUE ("professeur_id", "classe_id", "date_debut");



ALTER TABLE ONLY "public"."motifs_comportement"
    ADD CONSTRAINT "bareme_comportement_motif_key" UNIQUE ("motif");



ALTER TABLE ONLY "public"."motifs_comportement"
    ADD CONSTRAINT "bareme_comportement_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."classes"
    ADD CONSTRAINT "classes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."deductions_points"
    ADD CONSTRAINT "deductions_points_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."devoirs"
    ADD CONSTRAINT "devoirs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."devoirs_vus"
    ADD CONSTRAINT "devoirs_vus_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."devoirs_vus"
    ADD CONSTRAINT "devoirs_vus_unique" UNIQUE ("devoir_id", "eleve_id", "parent_user_id");



ALTER TABLE ONLY "public"."eleves"
    ADD CONSTRAINT "eleves_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."evaluations_arabe"
    ADD CONSTRAINT "evaluations_arabe_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."evaluations_arabe"
    ADD CONSTRAINT "evaluations_arabe_unique_eleve_date" UNIQUE ("eleve_id", "date_evaluation");



ALTER TABLE ONLY "public"."historique_actions_admin"
    ADD CONSTRAINT "historique_actions_admin_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."inscriptions"
    ADD CONSTRAINT "inscriptions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."justifications"
    ADD CONSTRAINT "justifications_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."notes_admin_eleves"
    ADD CONSTRAINT "notes_admin_eleves_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."notification_subscriptions"
    ADD CONSTRAINT "notification_subscriptions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."organisations"
    ADD CONSTRAINT "organisations_nom_key" UNIQUE ("nom");



ALTER TABLE ONLY "public"."organisations"
    ADD CONSTRAINT "organisations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."parametres_systeme"
    ADD CONSTRAINT "parametres_systeme_cle_key" UNIQUE ("cle");



ALTER TABLE ONLY "public"."parametres_systeme"
    ADD CONSTRAINT "parametres_systeme_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."parent_eleves"
    ADD CONSTRAINT "parent_eleves_parent_account_id_eleve_id_key" UNIQUE ("parent_account_id", "eleve_id");



ALTER TABLE ONLY "public"."parent_eleves"
    ADD CONSTRAINT "parent_eleves_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."points_comportement"
    ADD CONSTRAINT "points_comportement_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."presences"
    ADD CONSTRAINT "presences_eleve_id_date_classe_id_key" UNIQUE ("eleve_id", "date", "classe_id");



ALTER TABLE ONLY "public"."presences"
    ADD CONSTRAINT "presences_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."prises_en_charge"
    ADD CONSTRAINT "prises_en_charge_parent_responsable_id_eleve_id_actif_key" UNIQUE ("parent_responsable_id", "eleve_id", "actif");



ALTER TABLE ONLY "public"."prises_en_charge"
    ADD CONSTRAINT "prises_en_charge_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."professeur_accounts"
    ADD CONSTRAINT "professeur_accounts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."professeur_accounts"
    ADD CONSTRAINT "professeur_accounts_professeur_id_key" UNIQUE ("professeur_id");



ALTER TABLE ONLY "public"."professeur_accounts"
    ADD CONSTRAINT "professeur_accounts_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "public"."professeurs"
    ADD CONSTRAINT "professeurs_email_key" UNIQUE ("email");



ALTER TABLE ONLY "public"."professeurs"
    ADD CONSTRAINT "professeurs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."punitions"
    ADD CONSTRAINT "punitions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."recitations_coran"
    ADD CONSTRAINT "recitations_coran_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sessions_cours"
    ADD CONSTRAINT "sessions_cours_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."solde_points_eleves"
    ADD CONSTRAINT "solde_points_eleves_pkey" PRIMARY KEY ("eleve_id");



ALTER TABLE ONLY "public"."notification_subscriptions"
    ADD CONSTRAINT "unique_user_endpoint" UNIQUE ("user_id", "endpoint");



CREATE INDEX "idx_affectations_organisation" ON "public"."affectations_profs_classes" USING "btree" ("organisation_id");



CREATE INDEX "idx_affectations_professeur_classe" ON "public"."affectations_profs_classes" USING "btree" ("professeur_id", "classe_id") WHERE (("actif" = true) AND ("date_fin" IS NULL));



CREATE INDEX "idx_bareme_organisation" ON "public"."motifs_comportement" USING "btree" ("organisation_id");



CREATE INDEX "idx_classes_organisation" ON "public"."classes" USING "btree" ("organisation_id");



CREATE INDEX "idx_deductions_annee" ON "public"."deductions_points" USING "btree" ("annee_scolaire", "eleve_id");



CREATE INDEX "idx_deductions_classe" ON "public"."deductions_points" USING "btree" ("classe_id", "date_deduction" DESC);



CREATE INDEX "idx_deductions_eleve" ON "public"."deductions_points" USING "btree" ("eleve_id", "date_deduction" DESC);



CREATE INDEX "idx_deductions_organisation" ON "public"."deductions_points" USING "btree" ("organisation_id");



CREATE INDEX "idx_deductions_professeur" ON "public"."deductions_points" USING "btree" ("professeur_id", "date_deduction" DESC);



CREATE INDEX "idx_devoirs_classe" ON "public"."devoirs" USING "btree" ("classe_id");



CREATE INDEX "idx_devoirs_created_by" ON "public"."devoirs" USING "btree" ("created_by");



CREATE INDEX "idx_devoirs_deadline" ON "public"."devoirs" USING "btree" ("deadline");



CREATE INDEX "idx_devoirs_eleve" ON "public"."devoirs" USING "btree" ("eleve_id");



CREATE INDEX "idx_devoirs_organisation" ON "public"."devoirs" USING "btree" ("organisation_id");



CREATE INDEX "idx_devoirs_vus_devoir" ON "public"."devoirs_vus" USING "btree" ("devoir_id");



CREATE INDEX "idx_devoirs_vus_eleve" ON "public"."devoirs_vus" USING "btree" ("eleve_id");



CREATE INDEX "idx_eleves_actif" ON "public"."eleves" USING "btree" ("actif");



CREATE INDEX "idx_eleves_annee_scolaire" ON "public"."eleves" USING "btree" ("annee_scolaire");



CREATE INDEX "idx_eleves_archived" ON "public"."eleves" USING "btree" ("archived", "organisation_id");



CREATE INDEX "idx_eleves_classe" ON "public"."eleves" USING "btree" ("classe_id");



CREATE INDEX "idx_eleves_nom" ON "public"."eleves" USING "btree" ("nom", "prenom");



CREATE INDEX "idx_eleves_organisation" ON "public"."eleves" USING "btree" ("organisation_id");



CREATE INDEX "idx_eleves_reinscrit" ON "public"."eleves" USING "btree" ("reinscrit_annee_suivante") WHERE ("reinscrit_annee_suivante" = true);



CREATE INDEX "idx_eleves_statut_eleve" ON "public"."eleves" USING "btree" ("statut_eleve");



CREATE INDEX "idx_eleves_tuteur_phone" ON "public"."eleves" USING "btree" ("telephone_tuteur");



CREATE INDEX "idx_evaluations_arabe_classe" ON "public"."evaluations_arabe" USING "btree" ("classe_id");



CREATE INDEX "idx_evaluations_arabe_date" ON "public"."evaluations_arabe" USING "btree" ("date_evaluation" DESC);



CREATE INDEX "idx_evaluations_arabe_eleve" ON "public"."evaluations_arabe" USING "btree" ("eleve_id");



CREATE INDEX "idx_evaluations_arabe_org" ON "public"."evaluations_arabe" USING "btree" ("organisation_id");



CREATE INDEX "idx_evaluations_arabe_prof" ON "public"."evaluations_arabe" USING "btree" ("professeur_id");



CREATE INDEX "idx_historique_action_type" ON "public"."historique_actions_admin" USING "btree" ("action_type");



CREATE INDEX "idx_historique_admin_user" ON "public"."historique_actions_admin" USING "btree" ("admin_user_id");



CREATE INDEX "idx_historique_created_at" ON "public"."historique_actions_admin" USING "btree" ("created_at" DESC);



CREATE INDEX "idx_inscriptions_classe_id" ON "public"."inscriptions" USING "btree" ("classe_id");



CREATE INDEX "idx_inscriptions_date" ON "public"."inscriptions" USING "btree" ("created_at" DESC);



CREATE INDEX "idx_inscriptions_organisation" ON "public"."inscriptions" USING "btree" ("organisation_id");



CREATE INDEX "idx_inscriptions_statut" ON "public"."inscriptions" USING "btree" ("statut");



CREATE INDEX "idx_justifications_eleve" ON "public"."justifications" USING "btree" ("eleve_id");



CREATE INDEX "idx_justifications_organisation" ON "public"."justifications" USING "btree" ("organisation_id");



CREATE INDEX "idx_justifications_parent" ON "public"."justifications" USING "btree" ("parent_account_id");



CREATE INDEX "idx_justifications_presence" ON "public"."justifications" USING "btree" ("presence_id");



CREATE INDEX "idx_justifications_statut" ON "public"."justifications" USING "btree" ("statut");



CREATE INDEX "idx_messages_destinataire" ON "public"."messages" USING "btree" ("destinataire_account_id");



CREATE INDEX "idx_messages_eleve" ON "public"."messages" USING "btree" ("eleve_id");



CREATE INDEX "idx_messages_expediteur" ON "public"."messages" USING "btree" ("expediteur_account_id");



CREATE INDEX "idx_messages_non_lu" ON "public"."messages" USING "btree" ("destinataire_account_id", "lu") WHERE ("lu" = false);



CREATE INDEX "idx_messages_organisation" ON "public"."messages" USING "btree" ("organisation_id");



CREATE INDEX "idx_messages_parent" ON "public"."messages" USING "btree" ("parent_message_id");



CREATE INDEX "idx_notes_admin_eleves_eleve_id" ON "public"."notes_admin_eleves" USING "btree" ("eleve_id");



CREATE INDEX "idx_notes_admin_eleves_organisation_id" ON "public"."notes_admin_eleves" USING "btree" ("organisation_id");



CREATE INDEX "idx_notification_subscriptions_actif" ON "public"."notification_subscriptions" USING "btree" ("actif") WHERE ("actif" = true);



CREATE INDEX "idx_notification_subscriptions_user_id" ON "public"."notification_subscriptions" USING "btree" ("user_id");



CREATE INDEX "idx_parametres_cle" ON "public"."parametres_systeme" USING "btree" ("cle");



CREATE INDEX "idx_parent_eleves_actif" ON "public"."parent_eleves" USING "btree" ("actif") WHERE ("actif" = true);



CREATE INDEX "idx_parent_eleves_eleve" ON "public"."parent_eleves" USING "btree" ("eleve_id");



CREATE INDEX "idx_parent_eleves_organisation" ON "public"."parent_eleves" USING "btree" ("organisation_id");



CREATE INDEX "idx_parent_eleves_parent" ON "public"."parent_eleves" USING "btree" ("parent_account_id");



CREATE INDEX "idx_points_date" ON "public"."points_comportement" USING "btree" ("date" DESC);



CREATE INDEX "idx_points_eleve" ON "public"."points_comportement" USING "btree" ("eleve_id");



CREATE INDEX "idx_presences_annee" ON "public"."presences" USING "btree" ("annee_scolaire", "eleve_id");



CREATE INDEX "idx_presences_classe" ON "public"."presences" USING "btree" ("classe_id");



CREATE INDEX "idx_presences_classe_id" ON "public"."presences" USING "btree" ("classe_id");



CREATE INDEX "idx_presences_date" ON "public"."presences" USING "btree" ("date" DESC);



CREATE INDEX "idx_presences_date_classe" ON "public"."presences" USING "btree" ("date", "classe_id");



CREATE INDEX "idx_presences_eleve" ON "public"."presences" USING "btree" ("eleve_id");



CREATE INDEX "idx_presences_organisation" ON "public"."presences" USING "btree" ("organisation_id");



CREATE INDEX "idx_presences_statut" ON "public"."presences" USING "btree" ("statut");



CREATE INDEX "idx_prises_en_charge_eleve" ON "public"."prises_en_charge" USING "btree" ("eleve_id");



CREATE INDEX "idx_prises_en_charge_organisation" ON "public"."prises_en_charge" USING "btree" ("organisation_id");



CREATE INDEX "idx_prises_en_charge_parent" ON "public"."prises_en_charge" USING "btree" ("parent_responsable_id");



CREATE INDEX "idx_prises_en_charge_statut" ON "public"."prises_en_charge" USING "btree" ("statut");



CREATE INDEX "idx_professeur_accounts_organisation" ON "public"."professeur_accounts" USING "btree" ("organisation_id");



CREATE INDEX "idx_professeur_accounts_prise_en_charge" ON "public"."professeur_accounts" USING "btree" ("accepte_prise_en_charge") WHERE ("accepte_prise_en_charge" = true);



CREATE INDEX "idx_professeur_accounts_professeur_id" ON "public"."professeur_accounts" USING "btree" ("professeur_id") WHERE ("professeur_id" IS NOT NULL);



CREATE INDEX "idx_professeur_accounts_role" ON "public"."professeur_accounts" USING "btree" ("role");



CREATE INDEX "idx_professeur_accounts_user_id" ON "public"."professeur_accounts" USING "btree" ("user_id");



CREATE INDEX "idx_professeurs_organisation" ON "public"."professeurs" USING "btree" ("organisation_id");



CREATE INDEX "idx_punitions_annee" ON "public"."punitions" USING "btree" ("annee_scolaire", "eleve_id");



CREATE INDEX "idx_punitions_eleve" ON "public"."punitions" USING "btree" ("eleve_id", "date_punition" DESC);



CREATE INDEX "idx_punitions_organisation" ON "public"."punitions" USING "btree" ("organisation_id");



CREATE INDEX "idx_punitions_statut" ON "public"."punitions" USING "btree" ("statut", "date_punition" DESC);



CREATE INDEX "idx_recitations_annee" ON "public"."recitations_coran" USING "btree" ("annee_scolaire", "eleve_id");



CREATE INDEX "idx_recitations_classe" ON "public"."recitations_coran" USING "btree" ("classe_id", "date_recitation" DESC);



CREATE INDEX "idx_recitations_eleve" ON "public"."recitations_coran" USING "btree" ("eleve_id", "date_recitation" DESC);



CREATE INDEX "idx_recitations_organisation" ON "public"."recitations_coran" USING "btree" ("organisation_id");



CREATE INDEX "idx_recitations_professeur" ON "public"."recitations_coran" USING "btree" ("professeur_id", "date_recitation" DESC);



CREATE INDEX "idx_recitations_sourate_debut" ON "public"."recitations_coran" USING "btree" ("eleve_id", "sourate_debut_numero", "sourate_fin_numero" DESC);



CREATE INDEX "idx_recitations_sourate_fin" ON "public"."recitations_coran" USING "btree" ("eleve_id", "sourate_fin_numero", "verset_fin" DESC);



CREATE INDEX "idx_sessions_cours_classe" ON "public"."sessions_cours" USING "btree" ("classe_id");



CREATE INDEX "idx_sessions_cours_date" ON "public"."sessions_cours" USING "btree" ("date");



CREATE INDEX "idx_sessions_cours_prof_date" ON "public"."sessions_cours" USING "btree" ("professeur_id", "date");



CREATE INDEX "idx_sessions_cours_professeur" ON "public"."sessions_cours" USING "btree" ("professeur_id");



CREATE UNIQUE INDEX "idx_sessions_cours_unique" ON "public"."sessions_cours" USING "btree" ("professeur_id", "classe_id", "date") WHERE (("statut")::"text" <> 'annule'::"text");



CREATE INDEX "idx_sessions_organisation" ON "public"."sessions_cours" USING "btree" ("organisation_id");



CREATE INDEX "idx_solde_points_organisation" ON "public"."solde_points_eleves" USING "btree" ("organisation_id");



CREATE OR REPLACE TRIGGER "auto_link_professeur_id_on_insert" BEFORE INSERT ON "public"."professeur_accounts" FOR EACH ROW EXECUTE FUNCTION "public"."link_professeur_id"();



CREATE OR REPLACE TRIGGER "auto_link_professeur_id_on_update" BEFORE UPDATE ON "public"."professeur_accounts" FOR EACH ROW WHEN ((("old"."professeur_id" IS NULL) AND ((("new"."role")::"text" = 'professeur'::"text") OR ('professeur'::"text" = ANY ("new"."roles"))))) EXECUTE FUNCTION "public"."link_professeur_id"();



CREATE OR REPLACE TRIGGER "devoirs_updated_at" BEFORE UPDATE ON "public"."devoirs" FOR EACH ROW EXECUTE FUNCTION "public"."update_devoirs_updated_at"();



CREATE OR REPLACE TRIGGER "justifications_updated_at" BEFORE UPDATE ON "public"."justifications" FOR EACH ROW EXECUTE FUNCTION "public"."update_parent_eleves_updated_at"();



CREATE OR REPLACE TRIGGER "parent_eleves_updated_at" BEFORE UPDATE ON "public"."parent_eleves" FOR EACH ROW EXECUTE FUNCTION "public"."update_parent_eleves_updated_at"();



CREATE OR REPLACE TRIGGER "sessions_cours_updated_at" BEFORE UPDATE ON "public"."sessions_cours" FOR EACH ROW EXECUTE FUNCTION "public"."update_sessions_cours_updated_at"();



CREATE OR REPLACE TRIGGER "set_updated_at_notes_admin_eleves" BEFORE UPDATE ON "public"."notes_admin_eleves" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "set_updated_at_professeur_accounts" BEFORE UPDATE ON "public"."professeur_accounts" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "trigger_auto_assign_organisation_eleve" BEFORE INSERT OR UPDATE ON "public"."eleves" FOR EACH ROW EXECUTE FUNCTION "public"."auto_assign_organisation"();



CREATE OR REPLACE TRIGGER "trigger_auto_assign_organisation_inscription" BEFORE INSERT OR UPDATE ON "public"."inscriptions" FOR EACH ROW EXECUTE FUNCTION "public"."auto_assign_organisation"();



CREATE OR REPLACE TRIGGER "trigger_auto_org_affectations" BEFORE INSERT OR UPDATE ON "public"."affectations_profs_classes" FOR EACH ROW EXECUTE FUNCTION "public"."auto_assign_org_from_classe"();



CREATE OR REPLACE TRIGGER "trigger_auto_org_deductions" BEFORE INSERT OR UPDATE ON "public"."deductions_points" FOR EACH ROW EXECUTE FUNCTION "public"."auto_assign_org_from_eleve"();



CREATE OR REPLACE TRIGGER "trigger_auto_org_justifications" BEFORE INSERT OR UPDATE ON "public"."justifications" FOR EACH ROW EXECUTE FUNCTION "public"."auto_assign_org_from_eleve"();



CREATE OR REPLACE TRIGGER "trigger_auto_org_parent_eleves" BEFORE INSERT OR UPDATE ON "public"."parent_eleves" FOR EACH ROW EXECUTE FUNCTION "public"."auto_assign_org_from_eleve"();



CREATE OR REPLACE TRIGGER "trigger_auto_org_presences" BEFORE INSERT OR UPDATE ON "public"."presences" FOR EACH ROW EXECUTE FUNCTION "public"."auto_assign_org_from_eleve"();



CREATE OR REPLACE TRIGGER "trigger_auto_org_prises_en_charge" BEFORE INSERT OR UPDATE ON "public"."prises_en_charge" FOR EACH ROW EXECUTE FUNCTION "public"."auto_assign_org_from_eleve"();



CREATE OR REPLACE TRIGGER "trigger_auto_org_punitions" BEFORE INSERT OR UPDATE ON "public"."punitions" FOR EACH ROW EXECUTE FUNCTION "public"."auto_assign_org_from_eleve"();



CREATE OR REPLACE TRIGGER "trigger_auto_org_recitations" BEFORE INSERT OR UPDATE ON "public"."recitations_coran" FOR EACH ROW EXECUTE FUNCTION "public"."auto_assign_org_from_eleve"();



CREATE OR REPLACE TRIGGER "trigger_auto_org_sessions" BEFORE INSERT OR UPDATE ON "public"."sessions_cours" FOR EACH ROW EXECUTE FUNCTION "public"."auto_assign_org_from_classe"();



CREATE OR REPLACE TRIGGER "trigger_auto_org_solde" BEFORE INSERT OR UPDATE ON "public"."solde_points_eleves" FOR EACH ROW EXECUTE FUNCTION "public"."auto_assign_org_from_eleve"();



CREATE OR REPLACE TRIGGER "trigger_bareme_updated_at" BEFORE UPDATE ON "public"."motifs_comportement" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "trigger_deductions_updated_at" BEFORE UPDATE ON "public"."deductions_points" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "trigger_evaluations_arabe_updated_at" BEFORE UPDATE ON "public"."evaluations_arabe" FOR EACH ROW EXECUTE FUNCTION "public"."update_evaluations_arabe_updated_at"();



CREATE OR REPLACE TRIGGER "trigger_punitions_updated_at" BEFORE UPDATE ON "public"."punitions" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "trigger_recitations_updated_at" BEFORE UPDATE ON "public"."recitations_coran" FOR EACH ROW EXECUTE FUNCTION "public"."update_recitations_updated_at"();



CREATE OR REPLACE TRIGGER "trigger_solde_updated_at" BEFORE UPDATE ON "public"."solde_points_eleves" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "trigger_update_notification_subscriptions_timestamp" BEFORE UPDATE ON "public"."notification_subscriptions" FOR EACH ROW EXECUTE FUNCTION "public"."update_notification_subscriptions_updated_at"();



CREATE OR REPLACE TRIGGER "trigger_update_prises_en_charge_updated_at" BEFORE UPDATE ON "public"."prises_en_charge" FOR EACH ROW EXECUTE FUNCTION "public"."update_prises_en_charge_updated_at"();



CREATE OR REPLACE TRIGGER "trigger_update_solde_apres_deduction" AFTER INSERT ON "public"."deductions_points" FOR EACH ROW EXECUTE FUNCTION "public"."update_solde_apres_deduction"();



CREATE OR REPLACE TRIGGER "update_classes_updated_at" BEFORE UPDATE ON "public"."classes" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_eleves_updated_at" BEFORE UPDATE ON "public"."eleves" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_inscriptions_updated_at" BEFORE UPDATE ON "public"."inscriptions" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_presences_updated_at" BEFORE UPDATE ON "public"."presences" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_professeurs_updated_at" BEFORE UPDATE ON "public"."professeurs" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



ALTER TABLE ONLY "public"."affectations_profs_classes"
    ADD CONSTRAINT "affectations_profs_classes_classe_id_fkey" FOREIGN KEY ("classe_id") REFERENCES "public"."classes"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."affectations_profs_classes"
    ADD CONSTRAINT "affectations_profs_classes_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id");



ALTER TABLE ONLY "public"."affectations_profs_classes"
    ADD CONSTRAINT "affectations_profs_classes_professeur_id_fkey" FOREIGN KEY ("professeur_id") REFERENCES "public"."professeurs"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."motifs_comportement"
    ADD CONSTRAINT "bareme_comportement_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id");



ALTER TABLE ONLY "public"."classes"
    ADD CONSTRAINT "classes_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id");



ALTER TABLE ONLY "public"."deductions_points"
    ADD CONSTRAINT "deductions_points_bareme_id_fkey" FOREIGN KEY ("motif_id") REFERENCES "public"."motifs_comportement"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."deductions_points"
    ADD CONSTRAINT "deductions_points_classe_id_fkey" FOREIGN KEY ("classe_id") REFERENCES "public"."classes"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."deductions_points"
    ADD CONSTRAINT "deductions_points_eleve_id_fkey" FOREIGN KEY ("eleve_id") REFERENCES "public"."eleves"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."deductions_points"
    ADD CONSTRAINT "deductions_points_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id");



ALTER TABLE ONLY "public"."deductions_points"
    ADD CONSTRAINT "deductions_points_professeur_id_fkey" FOREIGN KEY ("professeur_id") REFERENCES "public"."professeurs"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."devoirs"
    ADD CONSTRAINT "devoirs_classe_id_fkey" FOREIGN KEY ("classe_id") REFERENCES "public"."classes"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."devoirs"
    ADD CONSTRAINT "devoirs_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."devoirs"
    ADD CONSTRAINT "devoirs_eleve_id_fkey" FOREIGN KEY ("eleve_id") REFERENCES "public"."eleves"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."devoirs"
    ADD CONSTRAINT "devoirs_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."devoirs_vus"
    ADD CONSTRAINT "devoirs_vus_devoir_id_fkey" FOREIGN KEY ("devoir_id") REFERENCES "public"."devoirs"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."devoirs_vus"
    ADD CONSTRAINT "devoirs_vus_eleve_id_fkey" FOREIGN KEY ("eleve_id") REFERENCES "public"."eleves"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."devoirs_vus"
    ADD CONSTRAINT "devoirs_vus_parent_user_id_fkey" FOREIGN KEY ("parent_user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."eleves"
    ADD CONSTRAINT "eleves_classe_id_fkey" FOREIGN KEY ("classe_id") REFERENCES "public"."classes"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."eleves"
    ADD CONSTRAINT "eleves_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id");



ALTER TABLE ONLY "public"."evaluations_arabe"
    ADD CONSTRAINT "evaluations_arabe_classe_id_fkey" FOREIGN KEY ("classe_id") REFERENCES "public"."classes"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."evaluations_arabe"
    ADD CONSTRAINT "evaluations_arabe_eleve_id_fkey" FOREIGN KEY ("eleve_id") REFERENCES "public"."eleves"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."evaluations_arabe"
    ADD CONSTRAINT "evaluations_arabe_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."evaluations_arabe"
    ADD CONSTRAINT "evaluations_arabe_professeur_id_fkey" FOREIGN KEY ("professeur_id") REFERENCES "public"."professeurs"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."inscriptions"
    ADD CONSTRAINT "inscriptions_classe_id_fkey" FOREIGN KEY ("classe_id") REFERENCES "public"."classes"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."inscriptions"
    ADD CONSTRAINT "inscriptions_eleve_id_fkey" FOREIGN KEY ("eleve_id") REFERENCES "public"."eleves"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."inscriptions"
    ADD CONSTRAINT "inscriptions_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id");



ALTER TABLE ONLY "public"."justifications"
    ADD CONSTRAINT "justifications_eleve_id_fkey" FOREIGN KEY ("eleve_id") REFERENCES "public"."eleves"("id");



ALTER TABLE ONLY "public"."justifications"
    ADD CONSTRAINT "justifications_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id");



ALTER TABLE ONLY "public"."justifications"
    ADD CONSTRAINT "justifications_parent_account_id_fkey" FOREIGN KEY ("parent_account_id") REFERENCES "public"."professeur_accounts"("id");



ALTER TABLE ONLY "public"."justifications"
    ADD CONSTRAINT "justifications_presence_id_fkey" FOREIGN KEY ("presence_id") REFERENCES "public"."presences"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."justifications"
    ADD CONSTRAINT "justifications_valideur_id_fkey" FOREIGN KEY ("valideur_id") REFERENCES "public"."professeur_accounts"("id");



ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_classe_id_fkey" FOREIGN KEY ("classe_id") REFERENCES "public"."classes"("id");



ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_destinataire_account_id_fkey" FOREIGN KEY ("destinataire_account_id") REFERENCES "public"."professeur_accounts"("id");



ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_eleve_id_fkey" FOREIGN KEY ("eleve_id") REFERENCES "public"."eleves"("id");



ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_expediteur_account_id_fkey" FOREIGN KEY ("expediteur_account_id") REFERENCES "public"."professeur_accounts"("id");



ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id");



ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_parent_message_id_fkey" FOREIGN KEY ("parent_message_id") REFERENCES "public"."messages"("id");



ALTER TABLE ONLY "public"."notes_admin_eleves"
    ADD CONSTRAINT "notes_admin_eleves_admin_account_id_fkey" FOREIGN KEY ("admin_account_id") REFERENCES "public"."professeur_accounts"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notes_admin_eleves"
    ADD CONSTRAINT "notes_admin_eleves_eleve_id_fkey" FOREIGN KEY ("eleve_id") REFERENCES "public"."eleves"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notes_admin_eleves"
    ADD CONSTRAINT "notes_admin_eleves_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notification_subscriptions"
    ADD CONSTRAINT "notification_subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."parent_eleves"
    ADD CONSTRAINT "parent_eleves_eleve_id_fkey" FOREIGN KEY ("eleve_id") REFERENCES "public"."eleves"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."parent_eleves"
    ADD CONSTRAINT "parent_eleves_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id");



ALTER TABLE ONLY "public"."parent_eleves"
    ADD CONSTRAINT "parent_eleves_parent_account_id_fkey" FOREIGN KEY ("parent_account_id") REFERENCES "public"."professeur_accounts"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."points_comportement"
    ADD CONSTRAINT "points_comportement_eleve_id_fkey" FOREIGN KEY ("eleve_id") REFERENCES "public"."eleves"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."points_comportement"
    ADD CONSTRAINT "points_comportement_professeur_id_fkey" FOREIGN KEY ("professeur_id") REFERENCES "public"."professeurs"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."presences"
    ADD CONSTRAINT "presences_classe_id_fkey" FOREIGN KEY ("classe_id") REFERENCES "public"."classes"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."presences"
    ADD CONSTRAINT "presences_eleve_id_fkey" FOREIGN KEY ("eleve_id") REFERENCES "public"."eleves"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."presences"
    ADD CONSTRAINT "presences_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id");



ALTER TABLE ONLY "public"."presences"
    ADD CONSTRAINT "presences_professeur_id_fkey" FOREIGN KEY ("professeur_id") REFERENCES "public"."professeurs"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."prises_en_charge"
    ADD CONSTRAINT "prises_en_charge_eleve_id_fkey" FOREIGN KEY ("eleve_id") REFERENCES "public"."eleves"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."prises_en_charge"
    ADD CONSTRAINT "prises_en_charge_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id");



ALTER TABLE ONLY "public"."prises_en_charge"
    ADD CONSTRAINT "prises_en_charge_parent_eleve_id_fkey" FOREIGN KEY ("parent_eleve_id") REFERENCES "public"."eleves"("id");



ALTER TABLE ONLY "public"."prises_en_charge"
    ADD CONSTRAINT "prises_en_charge_parent_responsable_id_fkey" FOREIGN KEY ("parent_responsable_id") REFERENCES "public"."professeur_accounts"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."professeur_accounts"
    ADD CONSTRAINT "professeur_accounts_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id");



ALTER TABLE ONLY "public"."professeur_accounts"
    ADD CONSTRAINT "professeur_accounts_professeur_id_fkey" FOREIGN KEY ("professeur_id") REFERENCES "public"."professeurs"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."professeur_accounts"
    ADD CONSTRAINT "professeur_accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."professeurs"
    ADD CONSTRAINT "professeurs_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id");



ALTER TABLE ONLY "public"."punitions"
    ADD CONSTRAINT "punitions_deduction_id_fkey" FOREIGN KEY ("deduction_id") REFERENCES "public"."deductions_points"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."punitions"
    ADD CONSTRAINT "punitions_eleve_id_fkey" FOREIGN KEY ("eleve_id") REFERENCES "public"."eleves"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."punitions"
    ADD CONSTRAINT "punitions_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id");



ALTER TABLE ONLY "public"."recitations_coran"
    ADD CONSTRAINT "recitations_coran_classe_id_fkey" FOREIGN KEY ("classe_id") REFERENCES "public"."classes"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."recitations_coran"
    ADD CONSTRAINT "recitations_coran_eleve_id_fkey" FOREIGN KEY ("eleve_id") REFERENCES "public"."eleves"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."recitations_coran"
    ADD CONSTRAINT "recitations_coran_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id");



ALTER TABLE ONLY "public"."recitations_coran"
    ADD CONSTRAINT "recitations_coran_professeur_id_fkey" FOREIGN KEY ("professeur_id") REFERENCES "public"."professeurs"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."sessions_cours"
    ADD CONSTRAINT "sessions_cours_classe_id_fkey" FOREIGN KEY ("classe_id") REFERENCES "public"."classes"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."sessions_cours"
    ADD CONSTRAINT "sessions_cours_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id");



ALTER TABLE ONLY "public"."sessions_cours"
    ADD CONSTRAINT "sessions_cours_professeur_id_fkey" FOREIGN KEY ("professeur_id") REFERENCES "public"."professeurs"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."solde_points_eleves"
    ADD CONSTRAINT "solde_points_eleves_eleve_id_fkey" FOREIGN KEY ("eleve_id") REFERENCES "public"."eleves"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."solde_points_eleves"
    ADD CONSTRAINT "solde_points_eleves_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id");



CREATE POLICY "Admin full access deductions" ON "public"."deductions_points" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND ('admin'::"text" = ANY ("professeur_accounts"."roles")) AND ("professeur_accounts"."actif" = true)))));



CREATE POLICY "Admin full access devoirs" ON "public"."devoirs" USING (("organisation_id" IN ( SELECT "professeur_accounts"."organisation_id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND (("professeur_accounts"."active_role" = 'admin'::"text") OR (("professeur_accounts"."role")::"text" = 'admin'::"text"))))));



CREATE POLICY "Admin full access motifs" ON "public"."motifs_comportement" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND ('admin'::"text" = ANY ("professeur_accounts"."roles")) AND ("professeur_accounts"."actif" = true)))));



CREATE POLICY "Admin voit tous les eleves de son org" ON "public"."eleves" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."professeur_accounts" "pa"
  WHERE (("pa"."user_id" = "auth"."uid"()) AND (("pa"."active_role" = 'admin'::"text") OR (("pa"."role")::"text" = 'admin'::"text")) AND ("pa"."organisation_id" = "eleves"."organisation_id")))));



CREATE POLICY "Admin/Prof view devoirs_vus" ON "public"."devoirs_vus" FOR SELECT USING (("devoir_id" IN ( SELECT "devoirs"."id"
   FROM "public"."devoirs"
  WHERE ("devoirs"."organisation_id" IN ( SELECT "professeur_accounts"."organisation_id"
           FROM "public"."professeur_accounts"
          WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND (("professeur_accounts"."active_role" = ANY (ARRAY['admin'::"text", 'professeur'::"text"])) OR (("professeur_accounts"."role")::"text" = ANY ((ARRAY['admin'::character varying, 'professeur'::character varying])::"text"[])))))))));



CREATE POLICY "Admins can create notes in their organisation" ON "public"."notes_admin_eleves" FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND ("professeur_accounts"."organisation_id" = "notes_admin_eleves"."organisation_id") AND ('admin'::"text" = ANY ("professeur_accounts"."roles"))))));



CREATE POLICY "Admins can delete their own notes" ON "public"."notes_admin_eleves" FOR DELETE USING ((EXISTS ( SELECT 1
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND ("professeur_accounts"."id" = "notes_admin_eleves"."admin_account_id") AND ('admin'::"text" = ANY ("professeur_accounts"."roles"))))));



CREATE POLICY "Admins can view notes in their organisation" ON "public"."notes_admin_eleves" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND ("professeur_accounts"."organisation_id" = "notes_admin_eleves"."organisation_id") AND ('admin'::"text" = ANY ("professeur_accounts"."roles"))))));



CREATE POLICY "Admins peuvent lire les professeurs de leur organisation" ON "public"."professeurs" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND ((("professeur_accounts"."role")::"text" = 'admin'::"text") OR ('admin'::"text" = ANY ("professeur_accounts"."roles"))) AND ("professeur_accounts"."organisation_id" = "professeurs"."organisation_id")))));



CREATE POLICY "Admins peuvent voir toutes les évaluations de leur org" ON "public"."evaluations_arabe" FOR SELECT TO "authenticated" USING (("organisation_id" IN ( SELECT "professeur_accounts"."organisation_id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND ('admin'::"text" = ANY ("professeur_accounts"."roles"))))));



CREATE POLICY "Admins: Full access to classes" ON "public"."classes" TO "authenticated" USING (("organisation_id" IN ( SELECT "professeur_accounts"."organisation_id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND (("professeur_accounts"."active_role" = 'admin'::"text") OR (("professeur_accounts"."role")::"text" = 'admin'::"text"))))));



CREATE POLICY "Admins: Full access to eleves" ON "public"."eleves" TO "authenticated" USING (("organisation_id" IN ( SELECT "professeur_accounts"."organisation_id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND (("professeur_accounts"."active_role" = 'admin'::"text") OR (("professeur_accounts"."role")::"text" = 'admin'::"text")) AND ("professeur_accounts"."actif" = true)))));



CREATE POLICY "Admins: Full access to justifications" ON "public"."justifications" TO "authenticated" USING (("organisation_id" IN ( SELECT "professeur_accounts"."organisation_id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND (("professeur_accounts"."active_role" = 'admin'::"text") OR (("professeur_accounts"."role")::"text" = 'admin'::"text")) AND ("professeur_accounts"."actif" = true)))));



CREATE POLICY "Admins: Full access to parent_eleves" ON "public"."parent_eleves" TO "authenticated" USING (("organisation_id" IN ( SELECT "professeur_accounts"."organisation_id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND (("professeur_accounts"."active_role" = 'admin'::"text") OR (("professeur_accounts"."role")::"text" = 'admin'::"text")) AND ("professeur_accounts"."actif" = true)))));



CREATE POLICY "Admins: Full access to presences" ON "public"."presences" TO "authenticated" USING (("organisation_id" IN ( SELECT "professeur_accounts"."organisation_id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND (("professeur_accounts"."active_role" = 'admin'::"text") OR (("professeur_accounts"."role")::"text" = 'admin'::"text")) AND ("professeur_accounts"."actif" = true)))));



CREATE POLICY "Admins: Full access to professeurs" ON "public"."professeurs" TO "authenticated" USING (("organisation_id" IN ( SELECT "professeur_accounts"."organisation_id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND (("professeur_accounts"."active_role" = 'admin'::"text") OR (("professeur_accounts"."role")::"text" = 'admin'::"text"))))));



CREATE POLICY "Admins: Full access to recitations_coran" ON "public"."recitations_coran" TO "authenticated" USING (("organisation_id" IN ( SELECT "professeur_accounts"."organisation_id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND (("professeur_accounts"."active_role" = 'admin'::"text") OR (("professeur_accounts"."role")::"text" = 'admin'::"text"))))));



CREATE POLICY "Admins: Full access to sessions_cours" ON "public"."sessions_cours" TO "authenticated" USING (("organisation_id" IN ( SELECT "professeur_accounts"."organisation_id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND (("professeur_accounts"."active_role" = 'admin'::"text") OR (("professeur_accounts"."role")::"text" = 'admin'::"text"))))));



CREATE POLICY "Admins: Manage affectations" ON "public"."affectations_profs_classes" TO "authenticated" USING (("organisation_id" IN ( SELECT "professeur_accounts"."organisation_id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND (("professeur_accounts"."active_role" = 'admin'::"text") OR (("professeur_accounts"."role")::"text" = 'admin'::"text"))))));



CREATE POLICY "Créer des messages" ON "public"."messages" FOR INSERT WITH CHECK (("expediteur_account_id" = ( SELECT "professeur_accounts"."id"
   FROM "public"."professeur_accounts"
  WHERE ("professeur_accounts"."user_id" = "auth"."uid"()))));



CREATE POLICY "Marquer comme lu" ON "public"."messages" FOR UPDATE USING (("destinataire_account_id" = ( SELECT "professeur_accounts"."id"
   FROM "public"."professeur_accounts"
  WHERE ("professeur_accounts"."user_id" = "auth"."uid"())))) WITH CHECK (("destinataire_account_id" = ( SELECT "professeur_accounts"."id"
   FROM "public"."professeur_accounts"
  WHERE ("professeur_accounts"."user_id" = "auth"."uid"()))));



CREATE POLICY "Parent manage own devoirs_vus" ON "public"."devoirs_vus" USING (("parent_user_id" = "auth"."uid"())) WITH CHECK (("parent_user_id" = "auth"."uid"()));



CREATE POLICY "Parent view devoirs" ON "public"."devoirs" FOR SELECT USING ((("eleve_id" IN ( SELECT "pe"."eleve_id"
   FROM ("public"."parent_eleves" "pe"
     JOIN "public"."professeur_accounts" "pa" ON (("pa"."id" = "pe"."parent_account_id")))
  WHERE (("pa"."user_id" = "auth"."uid"()) AND (("pa"."role")::"text" = 'parent'::"text")))) OR ("classe_id" IN ( SELECT "e"."classe_id"
   FROM (("public"."eleves" "e"
     JOIN "public"."parent_eleves" "pe" ON (("pe"."eleve_id" = "e"."id")))
     JOIN "public"."professeur_accounts" "pa" ON (("pa"."id" = "pe"."parent_account_id")))
  WHERE (("pa"."user_id" = "auth"."uid"()) AND (("pa"."role")::"text" = 'parent'::"text") AND ("e"."classe_id" IS NOT NULL))))));



CREATE POLICY "Parent voit ses enfants" ON "public"."eleves" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM ("public"."parent_eleves" "pe"
     JOIN "public"."professeur_accounts" "pa" ON (("pa"."id" = "pe"."parent_account_id")))
  WHERE (("pa"."user_id" = "auth"."uid"()) AND (("pa"."role")::"text" = 'parent'::"text") AND ("pe"."eleve_id" = "eleves"."id") AND ("pe"."actif" = true)))));



CREATE POLICY "Parents peuvent voir les évaluations de leurs enfants" ON "public"."evaluations_arabe" FOR SELECT TO "authenticated" USING (("eleve_id" IN ( SELECT "parent_eleves"."eleve_id"
   FROM "public"."parent_eleves"
  WHERE ("parent_eleves"."parent_account_id" IN ( SELECT "professeur_accounts"."id"
           FROM "public"."professeur_accounts"
          WHERE ("professeur_accounts"."user_id" = "auth"."uid"()))))));



CREATE POLICY "Parents: Manage their own justifications" ON "public"."justifications" TO "authenticated" USING (("parent_account_id" IN ( SELECT "professeur_accounts"."id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND (("professeur_accounts"."active_role" = 'parent'::"text") OR (("professeur_accounts"."role")::"text" = 'parent'::"text")) AND ("professeur_accounts"."actif" = true)))));



CREATE POLICY "Parents: Read professeurs" ON "public"."professeurs" FOR SELECT TO "authenticated" USING (("organisation_id" IN ( SELECT "professeur_accounts"."organisation_id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND (("professeur_accounts"."active_role" = 'parent'::"text") OR (("professeur_accounts"."role")::"text" = 'parent'::"text"))))));



CREATE POLICY "Parents: Read sessions of their children's classes" ON "public"."sessions_cours" FOR SELECT TO "authenticated" USING (("classe_id" IN ( SELECT "e"."classe_id"
   FROM (("public"."eleves" "e"
     JOIN "public"."parent_eleves" "pe" ON (("pe"."eleve_id" = "e"."id")))
     JOIN "public"."professeur_accounts" "pa" ON (("pa"."id" = "pe"."parent_account_id")))
  WHERE ("pa"."user_id" = "auth"."uid"()))));



CREATE POLICY "Parents: Read their children" ON "public"."eleves" FOR SELECT TO "authenticated" USING (("id" IN ( SELECT "pe"."eleve_id"
   FROM ("public"."parent_eleves" "pe"
     JOIN "public"."professeur_accounts" "pa" ON (("pe"."parent_account_id" = "pa"."id")))
  WHERE (("pa"."user_id" = "auth"."uid"()) AND ("pe"."actif" = true) AND ("pa"."actif" = true)))));



CREATE POLICY "Parents: Read their children presences" ON "public"."presences" FOR SELECT TO "authenticated" USING (("eleve_id" IN ( SELECT "pe"."eleve_id"
   FROM ("public"."parent_eleves" "pe"
     JOIN "public"."professeur_accounts" "pa" ON (("pe"."parent_account_id" = "pa"."id")))
  WHERE (("pa"."user_id" = "auth"."uid"()) AND ("pe"."actif" = true) AND ("pa"."actif" = true)))));



CREATE POLICY "Parents: Read their children's recitations" ON "public"."recitations_coran" FOR SELECT TO "authenticated" USING (("eleve_id" IN ( SELECT "pe"."eleve_id"
   FROM ("public"."parent_eleves" "pe"
     JOIN "public"."professeur_accounts" "pa" ON (("pa"."id" = "pe"."parent_account_id")))
  WHERE ("pa"."user_id" = "auth"."uid"()))));



CREATE POLICY "Parents: Read their own links" ON "public"."parent_eleves" FOR SELECT TO "authenticated" USING (("parent_account_id" IN ( SELECT "professeur_accounts"."id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND ("professeur_accounts"."actif" = true)))));



CREATE POLICY "Prof own devoirs access" ON "public"."devoirs" USING ((("created_by" = "auth"."uid"()) AND ("organisation_id" IN ( SELECT "professeur_accounts"."organisation_id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND (("professeur_accounts"."active_role" = 'professeur'::"text") OR (("professeur_accounts"."role")::"text" = 'professeur'::"text")))))));



CREATE POLICY "Prof voit ses eleves" ON "public"."eleves" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM ("public"."affectations_profs_classes" "apc"
     JOIN "public"."professeur_accounts" "pa" ON (("pa"."professeur_id" = "apc"."professeur_id")))
  WHERE (("pa"."user_id" = "auth"."uid"()) AND (("pa"."active_role" = 'professeur'::"text") OR (("pa"."role")::"text" = 'professeur'::"text")) AND ("apc"."classe_id" = "eleves"."classe_id") AND ("apc"."organisation_id" = "eleves"."organisation_id") AND ("apc"."actif" = true)))));



CREATE POLICY "Professeur gestion deductions" ON "public"."deductions_points" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."professeur_accounts" "pa"
  WHERE (("pa"."user_id" = "auth"."uid"()) AND (('professeur'::"text" = ANY ("pa"."roles")) OR ('admin'::"text" = ANY ("pa"."roles"))) AND ("pa"."actif" = true) AND ("pa"."professeur_id" = "pa"."professeur_id")))));



CREATE POLICY "Professeur lecture deductions" ON "public"."deductions_points" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."professeur_accounts" "pa"
  WHERE (("pa"."user_id" = "auth"."uid"()) AND (('professeur'::"text" = ANY ("pa"."roles")) OR ('admin'::"text" = ANY ("pa"."roles"))) AND ("pa"."actif" = true)))));



CREATE POLICY "Professeur lecture motifs" ON "public"."motifs_comportement" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND (('professeur'::"text" = ANY ("professeur_accounts"."roles")) OR ('admin'::"text" = ANY ("professeur_accounts"."roles"))) AND ("professeur_accounts"."actif" = true)))));



CREATE POLICY "Professeurs peuvent lire leur propre fiche" ON "public"."professeurs" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."professeur_id" = "professeurs"."id") AND ("professeur_accounts"."user_id" = "auth"."uid"())))));



CREATE POLICY "Profs peuvent créer des évaluations" ON "public"."evaluations_arabe" FOR INSERT TO "authenticated" WITH CHECK ((("professeur_id" IN ( SELECT "professeur_accounts"."professeur_id"
   FROM "public"."professeur_accounts"
  WHERE ("professeur_accounts"."user_id" = "auth"."uid"()))) AND ("classe_id" IN ( SELECT "affectations_profs_classes"."classe_id"
   FROM "public"."affectations_profs_classes"
  WHERE ("affectations_profs_classes"."professeur_id" = "affectations_profs_classes"."professeur_id")))));



CREATE POLICY "Profs peuvent modifier leurs évaluations" ON "public"."evaluations_arabe" FOR UPDATE TO "authenticated" USING (("professeur_id" IN ( SELECT "professeur_accounts"."professeur_id"
   FROM "public"."professeur_accounts"
  WHERE ("professeur_accounts"."user_id" = "auth"."uid"()))));



CREATE POLICY "Profs peuvent supprimer leurs évaluations" ON "public"."evaluations_arabe" FOR DELETE TO "authenticated" USING (("professeur_id" IN ( SELECT "professeur_accounts"."professeur_id"
   FROM "public"."professeur_accounts"
  WHERE ("professeur_accounts"."user_id" = "auth"."uid"()))));



CREATE POLICY "Profs peuvent voir les évaluations de leurs classes" ON "public"."evaluations_arabe" FOR SELECT TO "authenticated" USING (("classe_id" IN ( SELECT "affectations_profs_classes"."classe_id"
   FROM "public"."affectations_profs_classes"
  WHERE ("affectations_profs_classes"."professeur_id" IN ( SELECT "professeur_accounts"."professeur_id"
           FROM "public"."professeur_accounts"
          WHERE ("professeur_accounts"."user_id" = "auth"."uid"()))))));



CREATE POLICY "Profs: Manage presences in org" ON "public"."presences" TO "authenticated" USING (("organisation_id" IN ( SELECT "professeur_accounts"."organisation_id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND (("professeur_accounts"."active_role" = 'professeur'::"text") OR (("professeur_accounts"."role")::"text" = 'professeur'::"text")) AND ("professeur_accounts"."actif" = true)))));



CREATE POLICY "Profs: Manage recitations in their classes" ON "public"."recitations_coran" TO "authenticated" USING (("professeur_id" IN ( SELECT "professeur_accounts"."professeur_id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND ("professeur_accounts"."professeur_id" IS NOT NULL)))));



CREATE POLICY "Profs: Manage their own sessions" ON "public"."sessions_cours" TO "authenticated" USING (("professeur_id" IN ( SELECT "professeurs"."id"
   FROM "public"."professeurs"
  WHERE (("professeurs"."email")::"text" = (( SELECT "users"."email"
           FROM "auth"."users"
          WHERE ("users"."id" = "auth"."uid"())))::"text"))));



CREATE POLICY "Profs: Read and validate justifications in org" ON "public"."justifications" TO "authenticated" USING (("organisation_id" IN ( SELECT "professeur_accounts"."organisation_id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND (("professeur_accounts"."active_role" = 'professeur'::"text") OR (("professeur_accounts"."role")::"text" = 'professeur'::"text")) AND ("professeur_accounts"."actif" = true)))));



CREATE POLICY "Profs: Read eleves in org" ON "public"."eleves" FOR SELECT TO "authenticated" USING (("organisation_id" IN ( SELECT "professeur_accounts"."organisation_id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND (("professeur_accounts"."active_role" = 'professeur'::"text") OR (("professeur_accounts"."role")::"text" = 'professeur'::"text")) AND ("professeur_accounts"."actif" = true)))));



CREATE POLICY "Profs: Read org classes" ON "public"."classes" FOR SELECT TO "authenticated" USING (("organisation_id" IN ( SELECT "professeur_accounts"."organisation_id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND (("professeur_accounts"."active_role" = 'professeur'::"text") OR (("professeur_accounts"."role")::"text" = 'professeur'::"text"))))));



CREATE POLICY "Profs: Read parent_eleves in org" ON "public"."parent_eleves" FOR SELECT TO "authenticated" USING (("organisation_id" IN ( SELECT "professeur_accounts"."organisation_id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND (("professeur_accounts"."active_role" = 'professeur'::"text") OR (("professeur_accounts"."role")::"text" = 'professeur'::"text")) AND ("professeur_accounts"."actif" = true)))));



CREATE POLICY "Profs: Read professeurs in their org" ON "public"."professeurs" FOR SELECT TO "authenticated" USING (("organisation_id" IN ( SELECT "professeur_accounts"."organisation_id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND (("professeur_accounts"."active_role" = 'professeur'::"text") OR (("professeur_accounts"."role")::"text" = 'professeur'::"text"))))));



CREATE POLICY "Profs: Read their affectations" ON "public"."affectations_profs_classes" FOR SELECT TO "authenticated" USING (("professeur_id" IN ( SELECT "professeur_accounts"."professeur_id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND (("professeur_accounts"."active_role" = 'professeur'::"text") OR (("professeur_accounts"."role")::"text" = 'professeur'::"text"))))));



CREATE POLICY "Profs: Update their own profile" ON "public"."professeurs" FOR UPDATE TO "authenticated" USING (("id" IN ( SELECT "professeur_accounts"."id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND (("professeur_accounts"."active_role" = 'professeur'::"text") OR (("professeur_accounts"."role")::"text" = 'professeur'::"text"))))));



CREATE POLICY "Public: Read active classes" ON "public"."classes" FOR SELECT TO "authenticated", "anon" USING (("actif" = true));



CREATE POLICY "Public: Read organisations" ON "public"."organisations" FOR SELECT TO "anon" USING (true);



CREATE POLICY "Users can create their own subscriptions" ON "public"."notification_subscriptions" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can delete their own subscriptions" ON "public"."notification_subscriptions" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can update their own subscriptions" ON "public"."notification_subscriptions" FOR UPDATE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can view their own subscriptions" ON "public"."notification_subscriptions" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users: Read their organisation" ON "public"."organisations" FOR SELECT TO "authenticated" USING (("id" IN ( SELECT "professeur_accounts"."organisation_id"
   FROM "public"."professeur_accounts"
  WHERE (("professeur_accounts"."user_id" = "auth"."uid"()) AND ("professeur_accounts"."actif" = true)))));



CREATE POLICY "Voir ses messages" ON "public"."messages" FOR SELECT USING ((("expediteur_account_id" = ( SELECT "professeur_accounts"."id"
   FROM "public"."professeur_accounts"
  WHERE ("professeur_accounts"."user_id" = "auth"."uid"()))) OR ("destinataire_account_id" = ( SELECT "professeur_accounts"."id"
   FROM "public"."professeur_accounts"
  WHERE ("professeur_accounts"."user_id" = "auth"."uid"())))));



ALTER TABLE "public"."affectations_profs_classes" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."classes" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."devoirs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."devoirs_vus" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."eleves" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."evaluations_arabe" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."justifications" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."messages" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."notes_admin_eleves" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."notification_subscriptions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."organisations" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."parent_eleves" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."presences" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."professeurs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."recitations_coran" ENABLE ROW LEVEL SECURITY;




ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";

























































































































































GRANT ALL ON FUNCTION "public"."archiver_eleves_non_reinscrits"() TO "anon";
GRANT ALL ON FUNCTION "public"."archiver_eleves_non_reinscrits"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."archiver_eleves_non_reinscrits"() TO "service_role";



GRANT ALL ON FUNCTION "public"."auto_assign_org_from_classe"() TO "anon";
GRANT ALL ON FUNCTION "public"."auto_assign_org_from_classe"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."auto_assign_org_from_classe"() TO "service_role";



GRANT ALL ON FUNCTION "public"."auto_assign_org_from_eleve"() TO "anon";
GRANT ALL ON FUNCTION "public"."auto_assign_org_from_eleve"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."auto_assign_org_from_eleve"() TO "service_role";



GRANT ALL ON FUNCTION "public"."auto_assign_organisation"() TO "anon";
GRANT ALL ON FUNCTION "public"."auto_assign_organisation"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."auto_assign_organisation"() TO "service_role";



GRANT ALL ON FUNCTION "public"."calculer_solde_eleve"("p_eleve_id" "uuid", "p_date_debut_annee" "date") TO "anon";
GRANT ALL ON FUNCTION "public"."calculer_solde_eleve"("p_eleve_id" "uuid", "p_date_debut_annee" "date") TO "authenticated";
GRANT ALL ON FUNCTION "public"."calculer_solde_eleve"("p_eleve_id" "uuid", "p_date_debut_annee" "date") TO "service_role";



GRANT ALL ON FUNCTION "public"."generer_punition_si_seuil_atteint"("p_eleve_id" "uuid", "p_solde_actuel" integer, "p_deduction_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."generer_punition_si_seuil_atteint"("p_eleve_id" "uuid", "p_solde_actuel" integer, "p_deduction_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."generer_punition_si_seuil_atteint"("p_eleve_id" "uuid", "p_solde_actuel" integer, "p_deduction_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_active_role"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_active_role"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_active_role"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_derniere_progression_eleve"("p_eleve_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_derniere_progression_eleve"("p_eleve_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_derniere_progression_eleve"("p_eleve_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_organisation_id_from_type_cours"("type_cours" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_organisation_id_from_type_cours"("type_cours" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_organisation_id_from_type_cours"("type_cours" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_parametre_systeme"("p_cle" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_parametre_systeme"("p_cle" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_parametre_systeme"("p_cle" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_stats_sessions_professeur"("p_professeur_id" "uuid", "p_date_debut" "date", "p_date_fin" "date") TO "anon";
GRANT ALL ON FUNCTION "public"."get_stats_sessions_professeur"("p_professeur_id" "uuid", "p_date_debut" "date", "p_date_fin" "date") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_stats_sessions_professeur"("p_professeur_id" "uuid", "p_date_debut" "date", "p_date_fin" "date") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_user_role"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_user_role"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_user_role"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_user_roles"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_user_roles"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_user_roles"() TO "service_role";



GRANT ALL ON FUNCTION "public"."is_periode_inscription_active"() TO "anon";
GRANT ALL ON FUNCTION "public"."is_periode_inscription_active"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_periode_inscription_active"() TO "service_role";



GRANT ALL ON FUNCTION "public"."link_professeur_id"() TO "anon";
GRANT ALL ON FUNCTION "public"."link_professeur_id"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."link_professeur_id"() TO "service_role";



GRANT ALL ON FUNCTION "public"."nettoyer_ancienne_photo_eleve"("p_eleve_id" "uuid", "p_nouvelle_photo_url" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."nettoyer_ancienne_photo_eleve"("p_eleve_id" "uuid", "p_nouvelle_photo_url" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."nettoyer_ancienne_photo_eleve"("p_eleve_id" "uuid", "p_nouvelle_photo_url" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."professeur_a_acces_classe"("p_classe_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."professeur_a_acces_classe"("p_classe_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."professeur_a_acces_classe"("p_classe_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."reactiver_ancien_eleve"("p_eleve_id" "uuid", "p_note" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."reactiver_ancien_eleve"("p_eleve_id" "uuid", "p_note" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."reactiver_ancien_eleve"("p_eleve_id" "uuid", "p_note" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."reinitialiser_comportement_mensuel"() TO "anon";
GRANT ALL ON FUNCTION "public"."reinitialiser_comportement_mensuel"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."reinitialiser_comportement_mensuel"() TO "service_role";



GRANT ALL ON FUNCTION "public"."reinitialiser_reinscriptions"() TO "anon";
GRANT ALL ON FUNCTION "public"."reinitialiser_reinscriptions"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."reinitialiser_reinscriptions"() TO "service_role";



GRANT ALL ON FUNCTION "public"."set_active_role"("new_active_role" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."set_active_role"("new_active_role" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_active_role"("new_active_role" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."update_devoirs_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_devoirs_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_devoirs_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_evaluations_arabe_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_evaluations_arabe_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_evaluations_arabe_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_notification_subscriptions_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_notification_subscriptions_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_notification_subscriptions_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_parametre_systeme"("p_cle" "text", "p_valeur" "text", "p_admin_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."update_parametre_systeme"("p_cle" "text", "p_valeur" "text", "p_admin_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_parametre_systeme"("p_cle" "text", "p_valeur" "text", "p_admin_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."update_parent_eleves_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_parent_eleves_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_parent_eleves_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_prises_en_charge_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_prises_en_charge_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_prises_en_charge_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_recitations_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_recitations_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_recitations_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_sessions_cours_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_sessions_cours_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_sessions_cours_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_solde_apres_deduction"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_solde_apres_deduction"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_solde_apres_deduction"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "service_role";



GRANT ALL ON FUNCTION "public"."user_has_role"("required_role" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."user_has_role"("required_role" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."user_has_role"("required_role" "text") TO "service_role";


















GRANT ALL ON TABLE "public"."affectations_profs_classes" TO "anon";
GRANT ALL ON TABLE "public"."affectations_profs_classes" TO "authenticated";
GRANT ALL ON TABLE "public"."affectations_profs_classes" TO "service_role";



GRANT ALL ON TABLE "public"."classes" TO "anon";
GRANT ALL ON TABLE "public"."classes" TO "authenticated";
GRANT ALL ON TABLE "public"."classes" TO "service_role";



GRANT ALL ON TABLE "public"."deductions_points" TO "anon";
GRANT ALL ON TABLE "public"."deductions_points" TO "authenticated";
GRANT ALL ON TABLE "public"."deductions_points" TO "service_role";



GRANT ALL ON TABLE "public"."devoirs" TO "anon";
GRANT ALL ON TABLE "public"."devoirs" TO "authenticated";
GRANT ALL ON TABLE "public"."devoirs" TO "service_role";



GRANT ALL ON TABLE "public"."devoirs_vus" TO "anon";
GRANT ALL ON TABLE "public"."devoirs_vus" TO "authenticated";
GRANT ALL ON TABLE "public"."devoirs_vus" TO "service_role";



GRANT ALL ON TABLE "public"."eleves" TO "anon";
GRANT ALL ON TABLE "public"."eleves" TO "authenticated";
GRANT ALL ON TABLE "public"."eleves" TO "service_role";



GRANT ALL ON TABLE "public"."evaluations_arabe" TO "anon";
GRANT ALL ON TABLE "public"."evaluations_arabe" TO "authenticated";
GRANT ALL ON TABLE "public"."evaluations_arabe" TO "service_role";



GRANT ALL ON TABLE "public"."historique_actions_admin" TO "anon";
GRANT ALL ON TABLE "public"."historique_actions_admin" TO "authenticated";
GRANT ALL ON TABLE "public"."historique_actions_admin" TO "service_role";



GRANT ALL ON TABLE "public"."inscriptions" TO "anon";
GRANT ALL ON TABLE "public"."inscriptions" TO "authenticated";
GRANT ALL ON TABLE "public"."inscriptions" TO "service_role";



GRANT ALL ON TABLE "public"."justifications" TO "anon";
GRANT ALL ON TABLE "public"."justifications" TO "authenticated";
GRANT ALL ON TABLE "public"."justifications" TO "service_role";



GRANT ALL ON TABLE "public"."messages" TO "anon";
GRANT ALL ON TABLE "public"."messages" TO "authenticated";
GRANT ALL ON TABLE "public"."messages" TO "service_role";



GRANT ALL ON TABLE "public"."motifs_comportement" TO "anon";
GRANT ALL ON TABLE "public"."motifs_comportement" TO "authenticated";
GRANT ALL ON TABLE "public"."motifs_comportement" TO "service_role";



GRANT ALL ON TABLE "public"."notes_admin_eleves" TO "anon";
GRANT ALL ON TABLE "public"."notes_admin_eleves" TO "authenticated";
GRANT ALL ON TABLE "public"."notes_admin_eleves" TO "service_role";



GRANT ALL ON TABLE "public"."notification_subscriptions" TO "anon";
GRANT ALL ON TABLE "public"."notification_subscriptions" TO "authenticated";
GRANT ALL ON TABLE "public"."notification_subscriptions" TO "service_role";



GRANT ALL ON TABLE "public"."organisations" TO "anon";
GRANT ALL ON TABLE "public"."organisations" TO "authenticated";
GRANT ALL ON TABLE "public"."organisations" TO "service_role";



GRANT ALL ON TABLE "public"."parametres_systeme" TO "anon";
GRANT ALL ON TABLE "public"."parametres_systeme" TO "authenticated";
GRANT ALL ON TABLE "public"."parametres_systeme" TO "service_role";



GRANT ALL ON TABLE "public"."parent_eleves" TO "anon";
GRANT ALL ON TABLE "public"."parent_eleves" TO "authenticated";
GRANT ALL ON TABLE "public"."parent_eleves" TO "service_role";



GRANT ALL ON TABLE "public"."points_comportement" TO "anon";
GRANT ALL ON TABLE "public"."points_comportement" TO "authenticated";
GRANT ALL ON TABLE "public"."points_comportement" TO "service_role";



GRANT ALL ON TABLE "public"."presences" TO "anon";
GRANT ALL ON TABLE "public"."presences" TO "authenticated";
GRANT ALL ON TABLE "public"."presences" TO "service_role";



GRANT ALL ON TABLE "public"."prises_en_charge" TO "anon";
GRANT ALL ON TABLE "public"."prises_en_charge" TO "authenticated";
GRANT ALL ON TABLE "public"."prises_en_charge" TO "service_role";



GRANT ALL ON TABLE "public"."professeur_accounts" TO "anon";
GRANT ALL ON TABLE "public"."professeur_accounts" TO "authenticated";
GRANT ALL ON TABLE "public"."professeur_accounts" TO "service_role";



GRANT ALL ON TABLE "public"."professeurs" TO "anon";
GRANT ALL ON TABLE "public"."professeurs" TO "authenticated";
GRANT ALL ON TABLE "public"."professeurs" TO "service_role";



GRANT ALL ON TABLE "public"."punitions" TO "anon";
GRANT ALL ON TABLE "public"."punitions" TO "authenticated";
GRANT ALL ON TABLE "public"."punitions" TO "service_role";



GRANT ALL ON TABLE "public"."recitations_coran" TO "anon";
GRANT ALL ON TABLE "public"."recitations_coran" TO "authenticated";
GRANT ALL ON TABLE "public"."recitations_coran" TO "service_role";



GRANT ALL ON TABLE "public"."sessions_cours" TO "anon";
GRANT ALL ON TABLE "public"."sessions_cours" TO "authenticated";
GRANT ALL ON TABLE "public"."sessions_cours" TO "service_role";



GRANT ALL ON TABLE "public"."solde_points_eleves" TO "anon";
GRANT ALL ON TABLE "public"."solde_points_eleves" TO "authenticated";
GRANT ALL ON TABLE "public"."solde_points_eleves" TO "service_role";



GRANT ALL ON TABLE "public"."v_anciens_eleves" TO "anon";
GRANT ALL ON TABLE "public"."v_anciens_eleves" TO "authenticated";
GRANT ALL ON TABLE "public"."v_anciens_eleves" TO "service_role";



GRANT ALL ON TABLE "public"."v_eleves_a_reinscrire" TO "anon";
GRANT ALL ON TABLE "public"."v_eleves_a_reinscrire" TO "authenticated";
GRANT ALL ON TABLE "public"."v_eleves_a_reinscrire" TO "service_role";









ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";































