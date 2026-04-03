-- ==============================================
-- Migration initiale : schema complet ecole-management
-- Genere a partir de la base de donnees de production
-- Date : 2026-04-03
-- ==============================================
-- Ce fichier contient uniquement le schema public (tables metier).
-- Les schemas Supabase (auth, storage, vault, etc.) ont ete supprimes.
-- ==============================================

-- Extension requise pour gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS pgcrypto;





-- Name: public; Type: SCHEMA; Schema: -; Owner: -



-- Name: statut_eleve; Type: TYPE; Schema: public; Owner: -

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'statut_eleve') THEN
    CREATE TYPE public.statut_eleve AS ENUM ('actif', 'ancien_eleve');
  END IF;
END $$;


-- Name: archiver_eleves_non_reinscrits(); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.archiver_eleves_non_reinscrits() RETURNS TABLE(nb_archivages integer, eleves_archives json)
    LANGUAGE plpgsql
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


-- Name: auto_assign_org_from_classe(); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.auto_assign_org_from_classe() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.organisation_id IS NULL AND NEW.classe_id IS NOT NULL THEN
    SELECT organisation_id INTO NEW.organisation_id
    FROM classes WHERE id = NEW.classe_id;
  END IF;
  RETURN NEW;
END;
$$;


-- Name: auto_assign_org_from_eleve(); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.auto_assign_org_from_eleve() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.organisation_id IS NULL AND NEW.eleve_id IS NOT NULL THEN
    SELECT organisation_id INTO NEW.organisation_id
    FROM eleves WHERE id = NEW.eleve_id;
  END IF;
  RETURN NEW;
END;
$$;


-- Name: auto_assign_organisation(); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.auto_assign_organisation() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.organisation_id IS NULL AND NEW.formule_inscription IS NOT NULL THEN
    NEW.organisation_id := get_organisation_id_from_type_cours(NEW.formule_inscription);
  END IF;
  RETURN NEW;
END;
$$;


-- Name: calculer_solde_eleve(uuid, date); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.calculer_solde_eleve(p_eleve_id uuid, p_date_debut_annee date DEFAULT '2024-09-01'::date) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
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


-- Name: generer_punition_si_seuil_atteint(uuid, integer, uuid); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.generer_punition_si_seuil_atteint(p_eleve_id uuid, p_solde_actuel integer, p_deduction_id uuid) RETURNS void
    LANGUAGE plpgsql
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


-- Name: get_active_role(); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.get_active_role() RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  user_active_role TEXT;
BEGIN
  SELECT active_role INTO user_active_role
  FROM professeur_accounts
  WHERE user_id = ''
  AND actif = true
  LIMIT 1;

  RETURN COALESCE(user_active_role, 'unauthorized');
END;
$$;


-- Name: get_derniere_progression_eleve(uuid); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.get_derniere_progression_eleve(p_eleve_id uuid) RETURNS TABLE(sourate_debut_numero integer, sourate_debut_nom character varying, sourate_fin_numero integer, sourate_fin_nom character varying, dernier_verset_fin integer)
    LANGUAGE plpgsql SECURITY DEFINER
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


-- Name: get_organisation_id_from_type_cours(text); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.get_organisation_id_from_type_cours(type_cours text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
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


-- Name: get_parametre_systeme(text); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.get_parametre_systeme(p_cle text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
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


-- Name: get_stats_sessions_professeur(uuid, date, date); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.get_stats_sessions_professeur(p_professeur_id uuid, p_date_debut date DEFAULT NULL::date, p_date_fin date DEFAULT NULL::date) RETURNS TABLE(total_sessions bigint, sessions_terminees bigint, total_retard_minutes numeric, total_depart_anticipe_minutes numeric, moyenne_retard_minutes numeric, moyenne_depart_anticipe_minutes numeric, taux_ponctualite_arrivee numeric, taux_ponctualite_depart numeric, duree_moyenne_effective numeric, duree_moyenne_prevue numeric, taux_respect_duree numeric)
    LANGUAGE plpgsql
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


-- Name: get_user_role(); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.get_user_role() RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  user_active_role TEXT;
BEGIN
  SELECT COALESCE(active_role, role) INTO user_active_role
  FROM professeur_accounts
  WHERE user_id = ''
  AND actif = true
  LIMIT 1;

  RETURN COALESCE(user_active_role, 'unauthorized');
END;
$$;


-- Name: get_user_roles(); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.get_user_roles() RETURNS text[]
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  user_roles TEXT[];
BEGIN
  SELECT roles INTO user_roles
  FROM professeur_accounts
  WHERE user_id = ''
  AND actif = true
  LIMIT 1;

  RETURN COALESCE(user_roles, ARRAY[]::TEXT[]);
END;
$$;


-- Name: is_periode_inscription_active(); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.is_periode_inscription_active() RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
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


-- Name: link_professeur_id(); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.link_professeur_id() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
BEGIN
  -- Si le compte a le rôle professeur ET professeur_id est NULL
  IF (NEW.role = 'professeur' OR 'professeur' = ANY(NEW.roles)) 
     AND NEW.professeur_id IS NULL THEN
    
    -- Rechercher le professeur dans la table professeurs via users.email
    SELECT p.id INTO NEW.professeur_id
    FROM professeurs p
    INNER JOIN public.users u ON u.email = p.email
    WHERE u.id = NEW.user_id;
    
    -- Log si trouvé
    IF NEW.professeur_id IS NOT NULL THEN
      RAISE NOTICE 'Auto-linked professeur_id: % for user_id: %', NEW.professeur_id, NEW.user_id;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;


-- Name: nettoyer_ancienne_photo_eleve(uuid, text); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.nettoyer_ancienne_photo_eleve(p_eleve_id uuid, p_nouvelle_photo_url text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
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

    -- Nettoyage photo : le stockage local est gere par l'application
    -- Cette fonction est conservee pour compatibilite mais le nettoyage
    -- des fichiers physiques est fait cote applicatif
    NULL;

  END IF;
END;
$$;


-- Name: professeur_a_acces_classe(uuid); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.professeur_a_acces_classe(p_classe_id uuid) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_role TEXT;
  v_professeur_id UUID;
  v_has_access BOOLEAN;
BEGIN
  -- Récupérer le rôle de l'utilisateur
  SELECT role, professeur_id INTO v_role, v_professeur_id
  FROM professeur_accounts
  WHERE user_id = '' AND actif = true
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


-- Name: reactiver_ancien_eleve(uuid, text); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.reactiver_ancien_eleve(p_eleve_id uuid, p_note text DEFAULT NULL::text) RETURNS boolean
    LANGUAGE plpgsql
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


-- Name: reinitialiser_comportement_mensuel(); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.reinitialiser_comportement_mensuel() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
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


-- Name: reinitialiser_reinscriptions(); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.reinitialiser_reinscriptions() RETURNS integer
    LANGUAGE plpgsql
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


-- Name: set_active_role(text); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.set_active_role(new_active_role text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  user_roles TEXT[];
BEGIN
  -- Récupérer les rôles de l'utilisateur
  SELECT roles INTO user_roles
  FROM professeur_accounts
  WHERE user_id = ''
  AND actif = true;

  -- Vérifier que le nouveau rôle fait partie des rôles de l'utilisateur
  IF new_active_role = ANY(user_roles) THEN
    -- Mettre à jour le rôle actif
    UPDATE professeur_accounts
    SET
      active_role = new_active_role,
      updated_at = NOW()
    WHERE user_id = ''
    AND actif = true;

    RETURN TRUE;
  ELSE
    RETURN FALSE;
  END IF;
END;
$$;


-- Name: update_devoirs_updated_at(); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.update_devoirs_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


-- Name: update_evaluations_arabe_updated_at(); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.update_evaluations_arabe_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


-- Name: update_notification_subscriptions_updated_at(); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.update_notification_subscriptions_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


-- Name: update_parametre_systeme(text, text, uuid); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.update_parametre_systeme(p_cle text, p_valeur text, p_admin_user_id uuid DEFAULT NULL::uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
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


-- Name: update_parent_eleves_updated_at(); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.update_parent_eleves_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


-- Name: update_prises_en_charge_updated_at(); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.update_prises_en_charge_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


-- Name: update_recitations_updated_at(); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.update_recitations_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


-- Name: update_sessions_cours_updated_at(); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.update_sessions_cours_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;


-- Name: update_solde_apres_deduction(); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.update_solde_apres_deduction() RETURNS trigger
    LANGUAGE plpgsql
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


-- Name: update_updated_at(); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.update_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


-- Name: update_updated_at_column(); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.update_updated_at_column() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


-- Name: user_has_role(text); Type: FUNCTION; Schema: public; Owner: -

CREATE OR REPLACE FUNCTION public.user_has_role(required_role text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM professeur_accounts
    WHERE user_id = ''
    AND actif = true
    AND required_role = ANY(roles)
  );
END;
$$;




-- Name: affectations_profs_classes; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.affectations_profs_classes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    professeur_id uuid NOT NULL,
    classe_id uuid NOT NULL,
    date_debut date DEFAULT CURRENT_DATE NOT NULL,
    date_fin date,
    actif boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    organisation_id uuid
);


-- Name: classes; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.classes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    nom character varying(100) NOT NULL,
    description text,
    niveau character varying(50),
    capacite_max integer DEFAULT 30,
    jours_semaine text[],
    horaire_debut time without time zone,
    horaire_fin time without time zone,
    actif boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    organisation_id uuid,
    horaires_par_jour jsonb DEFAULT '{}'::jsonb
);


-- Name: deductions_points; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.deductions_points (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    eleve_id uuid NOT NULL,
    professeur_id uuid NOT NULL,
    classe_id uuid NOT NULL,
    motif_id uuid,
    motif character varying(200) NOT NULL,
    points_deduits integer NOT NULL,
    remarque text,
    date_deduction date DEFAULT CURRENT_DATE NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    organisation_id uuid,
    annee_scolaire text,
    punition text,
    CONSTRAINT deductions_points_points_deduits_check CHECK (((points_deduits >= '-100'::integer) AND (points_deduits <= 100)))
);


-- Name: devoirs; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.devoirs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organisation_id uuid NOT NULL,
    titre text NOT NULL,
    description text,
    note text,
    deadline timestamp with time zone,
    eleve_id uuid,
    classe_id uuid,
    created_by uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT devoirs_assignation_check CHECK ((((eleve_id IS NOT NULL) AND (classe_id IS NULL)) OR ((eleve_id IS NULL) AND (classe_id IS NOT NULL))))
);


-- Name: devoirs_vus; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.devoirs_vus (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    devoir_id uuid NOT NULL,
    eleve_id uuid NOT NULL,
    parent_user_id uuid NOT NULL,
    vu_at timestamp with time zone DEFAULT now() NOT NULL
);


-- Name: eleves; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.eleves (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    nom character varying(100) NOT NULL,
    prenom character varying(100) NOT NULL,
    date_naissance date NOT NULL,
    lieu_naissance character varying(255),
    sexe character varying(10),
    nom_tuteur character varying(100) NOT NULL,
    prenom_tuteur character varying(100) NOT NULL,
    telephone_tuteur character varying(20) NOT NULL,
    telephone_tuteur_2 character varying(20),
    email_tuteur character varying(255),
    adresse text NOT NULL,
    code_postal character varying(10),
    ville character varying(100),
    situation_parents character varying(50),
    nombre_freres_soeurs integer DEFAULT 0,
    handicap text,
    allergies text,
    autorisation_sortie boolean DEFAULT false,
    autorisation_photo boolean DEFAULT false,
    formule_inscription character varying(50) NOT NULL,
    classe_id uuid,
    actif boolean DEFAULT true,
    date_inscription date DEFAULT CURRENT_DATE,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    statut_eleve public.statut_eleve DEFAULT 'actif'::public.statut_eleve,
    reinscrit_annee_suivante boolean DEFAULT false,
    date_changement_statut timestamp with time zone,
    note_changement_statut text,
    photo_url text,
    besoin_prise_en_charge boolean DEFAULT false NOT NULL,
    comportement_dernier_reset_mois text DEFAULT to_char((CURRENT_DATE)::timestamp with time zone, 'YYYY-MM'::text),
    organisation_id uuid,
    telephone_maman character varying(20),
    archived boolean DEFAULT false,
    annee_scolaire text,
    assurance_url text,
    whatsapp_pere boolean DEFAULT false NOT NULL,
    whatsapp_maman boolean DEFAULT false NOT NULL,
    CONSTRAINT eleves_formule_inscription_check CHECK (((formule_inscription)::text = ANY (ARRAY[('Coran Homme'::character varying)::text, ('Coran Enfant'::character varying)::text, ('Coran Femme Semaine'::character varying)::text, ('Coran Femme Weekend'::character varying)::text, ('Arabe Enfant'::character varying)::text, ('Arabe Adulte'::character varying)::text]))),
    CONSTRAINT eleves_sexe_check CHECK (((sexe)::text = ANY (ARRAY[('M'::character varying)::text, ('F'::character varying)::text]))),
    CONSTRAINT eleves_situation_parents_check CHECK (((situation_parents IS NULL) OR ((situation_parents)::text = ANY (ARRAY[('Mariés'::character varying)::text, ('Divorcés'::character varying)::text, ('Veuf/Veuve'::character varying)::text, ('Célibataire'::character varying)::text, ('Autre'::character varying)::text])))),
    CONSTRAINT eleves_whatsapp_at_least_one CHECK (((whatsapp_pere = true) OR (whatsapp_maman = true)))
);


-- Name: evaluations_arabe; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.evaluations_arabe (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    eleve_id uuid NOT NULL,
    classe_id uuid NOT NULL,
    professeur_id uuid NOT NULL,
    organisation_id uuid NOT NULL,
    date_evaluation date DEFAULT CURRENT_DATE NOT NULL,
    appreciation character varying(50) NOT NULL,
    commentaire text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT evaluations_arabe_appreciation_check CHECK (((appreciation)::text = ANY (ARRAY[('Excellent'::character varying)::text, ('Très bien'::character varying)::text, ('Bien'::character varying)::text, ('Assez bien'::character varying)::text, ('Passable'::character varying)::text, ('Insuffisant'::character varying)::text, ('Absent'::character varying)::text])))
);


-- Name: historique_actions_admin; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.historique_actions_admin (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    admin_user_id uuid NOT NULL,
    action_type text NOT NULL,
    action_cible text,
    details jsonb,
    created_at timestamp with time zone DEFAULT now()
);


-- Name: inscriptions; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.inscriptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    nom character varying(100) NOT NULL,
    prenom character varying(100) NOT NULL,
    date_naissance date NOT NULL,
    lieu_naissance character varying(255),
    sexe character varying(10),
    nom_tuteur character varying(100) NOT NULL,
    prenom_tuteur character varying(100) NOT NULL,
    telephone_tuteur character varying(20) NOT NULL,
    telephone_tuteur_2 character varying(20),
    email_tuteur character varying(255),
    adresse text NOT NULL,
    code_postal character varying(10),
    ville character varying(100),
    situation_parents character varying(50),
    nombre_freres_soeurs integer DEFAULT 0,
    handicap text,
    allergies text,
    autorisation_sortie boolean DEFAULT false,
    autorisation_photo boolean DEFAULT false,
    formule_inscription character varying(50) NOT NULL,
    statut character varying(30) DEFAULT 'en_attente'::character varying,
    date_rdv timestamp with time zone,
    notes_admin text,
    raison_refus text,
    eleve_id uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    classe_id uuid,
    photo_url text,
    accepte_prise_en_charge boolean DEFAULT false,
    telephone_maman character varying(20) NOT NULL,
    adulte_arabe character varying(200),
    organisation_id uuid,
    type_inscrit character varying(20) DEFAULT 'enfant'::character varying,
    assurance_url text,
    whatsapp_pere boolean DEFAULT false NOT NULL,
    whatsapp_maman boolean DEFAULT false NOT NULL,
    CONSTRAINT inscriptions_formule_inscription_check CHECK (((formule_inscription)::text = ANY (ARRAY[('Coran Homme'::character varying)::text, ('Coran Enfant'::character varying)::text, ('Coran Femme Semaine'::character varying)::text, ('Coran Femme Weekend'::character varying)::text, ('Arabe Enfant'::character varying)::text, ('Arabe Adulte'::character varying)::text]))),
    CONSTRAINT inscriptions_sexe_check CHECK (((sexe)::text = ANY (ARRAY[('M'::character varying)::text, ('F'::character varying)::text]))),
    CONSTRAINT inscriptions_statut_check CHECK (((statut)::text = ANY (ARRAY[('en_attente'::character varying)::text, ('contacte'::character varying)::text, ('rdv_fixe'::character varying)::text, ('valide'::character varying)::text, ('refuse'::character varying)::text]))),
    CONSTRAINT inscriptions_type_inscrit_check CHECK (((type_inscrit)::text = ANY (ARRAY[('enfant'::character varying)::text, ('adulte'::character varying)::text]))),
    CONSTRAINT inscriptions_whatsapp_at_least_one CHECK (((whatsapp_pere = true) OR (whatsapp_maman = true)))
);


-- Name: justifications; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.justifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    presence_id uuid NOT NULL,
    parent_account_id uuid NOT NULL,
    eleve_id uuid NOT NULL,
    motif text NOT NULL,
    pieces_jointes jsonb,
    statut character varying(50) DEFAULT 'en_attente'::character varying,
    date_demande timestamp with time zone DEFAULT now(),
    date_traitement timestamp with time zone,
    valideur_id uuid,
    note_valideur text,
    raison_refus text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    organisation_id uuid,
    document_url text,
    CONSTRAINT justifications_statut_check CHECK (((statut)::text = ANY (ARRAY[('en_attente'::character varying)::text, ('valide'::character varying)::text, ('refuse'::character varying)::text])))
);


-- Name: messages; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organisation_id uuid NOT NULL,
    expediteur_account_id uuid NOT NULL,
    destinataire_account_id uuid,
    eleve_id uuid,
    classe_id uuid,
    sujet character varying(255) NOT NULL,
    contenu text NOT NULL,
    lu boolean DEFAULT false,
    date_lecture timestamp with time zone,
    parent_message_id uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


-- Name: motifs_comportement; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.motifs_comportement (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    motif character varying(200) NOT NULL,
    points_deduits integer NOT NULL,
    categorie character varying(50),
    description text,
    actif boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    organisation_id uuid,
    CONSTRAINT bareme_comportement_points_deduits_check CHECK ((points_deduits >= 0))
);


-- Name: notes_admin_eleves; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.notes_admin_eleves (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    eleve_id uuid NOT NULL,
    admin_account_id uuid NOT NULL,
    organisation_id uuid,
    contenu text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


-- Name: notification_subscriptions; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.notification_subscriptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    endpoint text NOT NULL,
    p256dh text NOT NULL,
    auth text NOT NULL,
    device_info jsonb,
    actif boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


-- Name: organisations; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.organisations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    nom text NOT NULL,
    description text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    inscriptions_ouvertes boolean DEFAULT false
);


-- Name: parametres_systeme; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.parametres_systeme (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    cle text NOT NULL,
    valeur text NOT NULL,
    description text,
    type_donnee text DEFAULT 'text'::text,
    modifiable_par_admin boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


-- Name: parent_eleves; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.parent_eleves (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    parent_account_id uuid NOT NULL,
    eleve_id uuid NOT NULL,
    relation character varying(50),
    contact_principal boolean DEFAULT false,
    actif boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    organisation_id uuid
);


-- Name: points_comportement; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.points_comportement (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    eleve_id uuid NOT NULL,
    professeur_id uuid,
    points integer NOT NULL,
    motif text NOT NULL,
    type character varying(20),
    date date DEFAULT CURRENT_DATE,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT points_comportement_type_check CHECK (((type)::text = ANY (ARRAY[('positif'::character varying)::text, ('negatif'::character varying)::text])))
);


-- Name: presences; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.presences (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    eleve_id uuid NOT NULL,
    classe_id uuid NOT NULL,
    professeur_id uuid,
    date date DEFAULT CURRENT_DATE NOT NULL,
    statut character varying(20) NOT NULL,
    justifie boolean DEFAULT false,
    motif_justification text,
    date_justification timestamp with time zone,
    notes text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    duree_retard integer,
    organisation_id uuid,
    annee_scolaire text,
    CONSTRAINT presences_statut_check CHECK (((statut)::text = ANY (ARRAY[('present'::character varying)::text, ('absent'::character varying)::text, ('retard'::character varying)::text])))
);


-- Name: prises_en_charge; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.prises_en_charge (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    parent_responsable_id uuid,
    eleve_id uuid NOT NULL,
    statut character varying(50) DEFAULT 'en_attente'::character varying NOT NULL,
    date_demande timestamp with time zone DEFAULT now() NOT NULL,
    date_reponse timestamp with time zone,
    date_fin timestamp with time zone,
    note_admin text,
    note_parent text,
    actif boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    parent_eleve_id uuid,
    organisation_id uuid,
    CONSTRAINT prises_en_charge_statut_check CHECK (((statut)::text = ANY (ARRAY[('en_attente'::character varying)::text, ('accepte'::character varying)::text, ('refuse'::character varying)::text, ('termine'::character varying)::text])))
);


-- Name: professeur_accounts; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.professeur_accounts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    professeur_id uuid,
    role character varying(20) DEFAULT 'professeur'::character varying NOT NULL,
    actif boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    accepte_prise_en_charge boolean DEFAULT false,
    roles text[] DEFAULT ARRAY[]::text[],
    active_role text,
    organisation_id uuid,
    CONSTRAINT professeur_accounts_role_check CHECK (((role)::text = ANY (ARRAY[('admin'::character varying)::text, ('professeur'::character varying)::text, ('parent'::character varying)::text, ('admin_system'::character varying)::text])))
);


-- Name: professeurs; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.professeurs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    nom character varying(100) NOT NULL,
    prenom character varying(100) NOT NULL,
    email character varying(255) NOT NULL,
    telephone character varying(20),
    actif boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    organisation_id uuid
);


-- Name: punitions; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.punitions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    eleve_id uuid NOT NULL,
    deduction_id uuid,
    type_punition character varying(50) NOT NULL,
    seuil_atteint integer NOT NULL,
    description text NOT NULL,
    statut character varying(20) DEFAULT 'en_attente'::character varying,
    date_punition date DEFAULT CURRENT_DATE NOT NULL,
    date_execution date,
    note_execution text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    organisation_id uuid,
    annee_scolaire text,
    CONSTRAINT punitions_statut_check CHECK (((statut)::text = ANY (ARRAY[('en_attente'::character varying)::text, ('effectuee'::character varying)::text, ('annulee'::character varying)::text])))
);


-- Name: recitations_coran; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.recitations_coran (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    eleve_id uuid NOT NULL,
    professeur_id uuid NOT NULL,
    classe_id uuid NOT NULL,
    sourate_debut_numero integer NOT NULL,
    sourate_debut_nom character varying(100) NOT NULL,
    verset_debut integer NOT NULL,
    verset_fin integer NOT NULL,
    note character varying(20) NOT NULL,
    remarque text,
    date_recitation date DEFAULT CURRENT_DATE NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    organisation_id uuid,
    annee_scolaire text,
    sourate_fin_numero integer NOT NULL,
    sourate_fin_nom character varying(100) NOT NULL,
    CONSTRAINT recitations_coran_check CHECK ((verset_fin >= verset_debut)),
    CONSTRAINT recitations_coran_note_check CHECK (((note)::text = ANY (ARRAY[('a_refaire'::character varying)::text, ('assez_bien'::character varying)::text, ('bien'::character varying)::text, ('tres_bien'::character varying)::text, ('excellent'::character varying)::text]))),
    CONSTRAINT recitations_coran_sourate_fin_numero_check CHECK (((sourate_fin_numero >= 1) AND (sourate_fin_numero <= 114))),
    CONSTRAINT recitations_coran_sourate_numero_check CHECK (((sourate_debut_numero >= 1) AND (sourate_debut_numero <= 114))),
    CONSTRAINT recitations_coran_verset_debut_check CHECK ((verset_debut >= 1)),
    CONSTRAINT recitations_sourate_plage_valide CHECK ((sourate_fin_numero >= sourate_debut_numero)),
    CONSTRAINT recitations_versets_meme_sourate_valides CHECK ((((sourate_debut_numero = sourate_fin_numero) AND (verset_fin >= verset_debut)) OR (sourate_debut_numero < sourate_fin_numero)))
);


-- Name: sessions_cours; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.sessions_cours (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    professeur_id uuid NOT NULL,
    classe_id uuid NOT NULL,
    date date DEFAULT CURRENT_DATE NOT NULL,
    heure_arrivee time without time zone NOT NULL,
    heure_depart time without time zone,
    heure_prevue_debut time without time zone NOT NULL,
    heure_prevue_fin time without time zone NOT NULL,
    retard_minutes integer GENERATED ALWAYS AS (
CASE
    WHEN (heure_arrivee > heure_prevue_debut) THEN (EXTRACT(epoch FROM (heure_arrivee - heure_prevue_debut)) / (60)::numeric)
    ELSE (0)::numeric
END) STORED,
    depart_anticipe_minutes integer GENERATED ALWAYS AS (
CASE
    WHEN ((heure_depart IS NOT NULL) AND (heure_depart < heure_prevue_fin)) THEN (EXTRACT(epoch FROM (heure_prevue_fin - heure_depart)) / (60)::numeric)
    ELSE (0)::numeric
END) STORED,
    duree_effective_minutes integer GENERATED ALWAYS AS (
CASE
    WHEN (heure_depart IS NOT NULL) THEN (EXTRACT(epoch FROM (heure_depart - heure_arrivee)) / (60)::numeric)
    ELSE NULL::numeric
END) STORED,
    duree_prevue_minutes integer GENERATED ALWAYS AS ((EXTRACT(epoch FROM (heure_prevue_fin - heure_prevue_debut)) / (60)::numeric)) STORED,
    notes text,
    statut character varying(20) DEFAULT 'en_cours'::character varying,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    organisation_id uuid,
    CONSTRAINT sessions_cours_statut_check CHECK (((statut)::text = ANY (ARRAY[('en_cours'::character varying)::text, ('termine'::character varying)::text, ('annule'::character varying)::text])))
);


-- Name: solde_points_eleves; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.solde_points_eleves (
    eleve_id uuid NOT NULL,
    points_actuels integer DEFAULT 100 NOT NULL,
    total_deduit integer DEFAULT 0 NOT NULL,
    derniere_deduction_date date,
    derniere_reinitialisation_date date,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    organisation_id uuid,
    CONSTRAINT solde_points_eleves_points_actuels_check CHECK (((points_actuels >= 0) AND (points_actuels <= 100)))
);


-- Name: users; Type: TABLE; Schema: public; Owner: -

CREATE TABLE IF NOT EXISTS public.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email character varying(255) NOT NULL,
    password_hash character varying(255) NOT NULL,
    email_verified timestamp without time zone,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    reset_token character varying,
    reset_token_expires timestamp with time zone
);


-- Name: v_anciens_eleves; Type: VIEW; Schema: public; Owner: -

CREATE VIEW IF NOT EXISTS public.v_anciens_eleves AS
 SELECT e.id,
    e.nom,
    e.prenom,
    e.date_naissance,
    e.lieu_naissance,
    e.sexe,
    e.nom_tuteur,
    e.prenom_tuteur,
    e.telephone_tuteur,
    e.telephone_tuteur_2,
    e.email_tuteur,
    e.adresse,
    e.code_postal,
    e.ville,
    e.situation_parents,
    e.nombre_freres_soeurs,
    e.handicap,
    e.allergies,
    e.autorisation_sortie,
    e.autorisation_photo,
    e.formule_inscription,
    e.classe_id,
    e.actif,
    e.date_inscription,
    e.created_at,
    e.updated_at,
    e.statut_eleve,
    e.reinscrit_annee_suivante,
    e.date_changement_statut,
    e.note_changement_statut,
    c.nom AS classe_nom,
    c.niveau AS classe_niveau
   FROM (public.eleves e
     LEFT JOIN public.classes c ON ((c.id = e.classe_id)))
  WHERE (e.statut_eleve = 'ancien_eleve'::public.statut_eleve)
  ORDER BY e.date_changement_statut DESC NULLS LAST, e.nom, e.prenom;


-- Name: v_eleves_a_reinscrire; Type: VIEW; Schema: public; Owner: -

CREATE VIEW IF NOT EXISTS public.v_eleves_a_reinscrire AS
 SELECT e.id,
    e.nom,
    e.prenom,
    e.formule_inscription,
    e.reinscrit_annee_suivante,
    c.nom AS classe_nom
   FROM (public.eleves e
     LEFT JOIN public.classes c ON ((c.id = e.classe_id)))
  WHERE ((e.statut_eleve = 'actif'::public.statut_eleve) AND (e.actif = true))
  ORDER BY e.reinscrit_annee_suivante, e.nom, e.prenom;


-- Name: affectations_profs_classes affectations_profs_classes_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.affectations_profs_classes
    ADD CONSTRAINT affectations_profs_classes_pkey PRIMARY KEY (id);


-- Name: affectations_profs_classes affectations_profs_classes_professeur_id_classe_id_date_deb_key; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.affectations_profs_classes
    ADD CONSTRAINT affectations_profs_classes_professeur_id_classe_id_date_deb_key UNIQUE (professeur_id, classe_id, date_debut);


-- Name: motifs_comportement bareme_comportement_motif_key; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.motifs_comportement
    ADD CONSTRAINT bareme_comportement_motif_key UNIQUE (motif);


-- Name: motifs_comportement bareme_comportement_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.motifs_comportement
    ADD CONSTRAINT bareme_comportement_pkey PRIMARY KEY (id);


-- Name: classes classes_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.classes
    ADD CONSTRAINT classes_pkey PRIMARY KEY (id);


-- Name: deductions_points deductions_points_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.deductions_points
    ADD CONSTRAINT deductions_points_pkey PRIMARY KEY (id);


-- Name: devoirs devoirs_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.devoirs
    ADD CONSTRAINT devoirs_pkey PRIMARY KEY (id);


-- Name: devoirs_vus devoirs_vus_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.devoirs_vus
    ADD CONSTRAINT devoirs_vus_pkey PRIMARY KEY (id);


-- Name: devoirs_vus devoirs_vus_unique; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.devoirs_vus
    ADD CONSTRAINT devoirs_vus_unique UNIQUE (devoir_id, eleve_id, parent_user_id);


-- Name: eleves eleves_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.eleves
    ADD CONSTRAINT eleves_pkey PRIMARY KEY (id);


-- Name: evaluations_arabe evaluations_arabe_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.evaluations_arabe
    ADD CONSTRAINT evaluations_arabe_pkey PRIMARY KEY (id);


-- Name: evaluations_arabe evaluations_arabe_unique_eleve_date; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.evaluations_arabe
    ADD CONSTRAINT evaluations_arabe_unique_eleve_date UNIQUE (eleve_id, date_evaluation);


-- Name: historique_actions_admin historique_actions_admin_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.historique_actions_admin
    ADD CONSTRAINT historique_actions_admin_pkey PRIMARY KEY (id);


-- Name: inscriptions inscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.inscriptions
    ADD CONSTRAINT inscriptions_pkey PRIMARY KEY (id);


-- Name: justifications justifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.justifications
    ADD CONSTRAINT justifications_pkey PRIMARY KEY (id);


-- Name: messages messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (id);


-- Name: notes_admin_eleves notes_admin_eleves_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.notes_admin_eleves
    ADD CONSTRAINT notes_admin_eleves_pkey PRIMARY KEY (id);


-- Name: notification_subscriptions notification_subscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.notification_subscriptions
    ADD CONSTRAINT notification_subscriptions_pkey PRIMARY KEY (id);


-- Name: organisations organisations_nom_key; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.organisations
    ADD CONSTRAINT organisations_nom_key UNIQUE (nom);


-- Name: organisations organisations_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.organisations
    ADD CONSTRAINT organisations_pkey PRIMARY KEY (id);


-- Name: parametres_systeme parametres_systeme_cle_key; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.parametres_systeme
    ADD CONSTRAINT parametres_systeme_cle_key UNIQUE (cle);


-- Name: parametres_systeme parametres_systeme_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.parametres_systeme
    ADD CONSTRAINT parametres_systeme_pkey PRIMARY KEY (id);


-- Name: parent_eleves parent_eleves_parent_account_id_eleve_id_key; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.parent_eleves
    ADD CONSTRAINT parent_eleves_parent_account_id_eleve_id_key UNIQUE (parent_account_id, eleve_id);


-- Name: parent_eleves parent_eleves_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.parent_eleves
    ADD CONSTRAINT parent_eleves_pkey PRIMARY KEY (id);


-- Name: points_comportement points_comportement_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.points_comportement
    ADD CONSTRAINT points_comportement_pkey PRIMARY KEY (id);


-- Name: presences presences_eleve_id_date_classe_id_key; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.presences
    ADD CONSTRAINT presences_eleve_id_date_classe_id_key UNIQUE (eleve_id, date, classe_id);


-- Name: presences presences_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.presences
    ADD CONSTRAINT presences_pkey PRIMARY KEY (id);


-- Name: prises_en_charge prises_en_charge_parent_responsable_id_eleve_id_actif_key; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.prises_en_charge
    ADD CONSTRAINT prises_en_charge_parent_responsable_id_eleve_id_actif_key UNIQUE (parent_responsable_id, eleve_id, actif);


-- Name: prises_en_charge prises_en_charge_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.prises_en_charge
    ADD CONSTRAINT prises_en_charge_pkey PRIMARY KEY (id);


-- Name: professeur_accounts professeur_accounts_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.professeur_accounts
    ADD CONSTRAINT professeur_accounts_pkey PRIMARY KEY (id);


-- Name: professeur_accounts professeur_accounts_professeur_id_key; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.professeur_accounts
    ADD CONSTRAINT professeur_accounts_professeur_id_key UNIQUE (professeur_id);


-- Name: professeur_accounts professeur_accounts_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.professeur_accounts
    ADD CONSTRAINT professeur_accounts_user_id_key UNIQUE (user_id);


-- Name: professeurs professeurs_email_key; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.professeurs
    ADD CONSTRAINT professeurs_email_key UNIQUE (email);


-- Name: professeurs professeurs_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.professeurs
    ADD CONSTRAINT professeurs_pkey PRIMARY KEY (id);


-- Name: punitions punitions_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.punitions
    ADD CONSTRAINT punitions_pkey PRIMARY KEY (id);


-- Name: recitations_coran recitations_coran_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.recitations_coran
    ADD CONSTRAINT recitations_coran_pkey PRIMARY KEY (id);


-- Name: sessions_cours sessions_cours_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.sessions_cours
    ADD CONSTRAINT sessions_cours_pkey PRIMARY KEY (id);


-- Name: solde_points_eleves solde_points_eleves_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.solde_points_eleves
    ADD CONSTRAINT solde_points_eleves_pkey PRIMARY KEY (eleve_id);


-- Name: notification_subscriptions unique_user_endpoint; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.notification_subscriptions
    ADD CONSTRAINT unique_user_endpoint UNIQUE (user_id, endpoint);


-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


-- Name: idx_affectations_organisation; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_affectations_organisation ON public.affectations_profs_classes USING btree (organisation_id);


-- Name: idx_affectations_professeur_classe; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_affectations_professeur_classe ON public.affectations_profs_classes USING btree (professeur_id, classe_id) WHERE ((actif = true) AND (date_fin IS NULL));


-- Name: idx_bareme_organisation; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_bareme_organisation ON public.motifs_comportement USING btree (organisation_id);


-- Name: idx_classes_organisation; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_classes_organisation ON public.classes USING btree (organisation_id);


-- Name: idx_deductions_annee; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_deductions_annee ON public.deductions_points USING btree (annee_scolaire, eleve_id);


-- Name: idx_deductions_classe; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_deductions_classe ON public.deductions_points USING btree (classe_id, date_deduction DESC);


-- Name: idx_deductions_eleve; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_deductions_eleve ON public.deductions_points USING btree (eleve_id, date_deduction DESC);


-- Name: idx_deductions_organisation; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_deductions_organisation ON public.deductions_points USING btree (organisation_id);


-- Name: idx_deductions_professeur; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_deductions_professeur ON public.deductions_points USING btree (professeur_id, date_deduction DESC);


-- Name: idx_devoirs_classe; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_devoirs_classe ON public.devoirs USING btree (classe_id);


-- Name: idx_devoirs_created_by; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_devoirs_created_by ON public.devoirs USING btree (created_by);


-- Name: idx_devoirs_deadline; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_devoirs_deadline ON public.devoirs USING btree (deadline);


-- Name: idx_devoirs_eleve; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_devoirs_eleve ON public.devoirs USING btree (eleve_id);


-- Name: idx_devoirs_organisation; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_devoirs_organisation ON public.devoirs USING btree (organisation_id);


-- Name: idx_devoirs_vus_devoir; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_devoirs_vus_devoir ON public.devoirs_vus USING btree (devoir_id);


-- Name: idx_devoirs_vus_eleve; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_devoirs_vus_eleve ON public.devoirs_vus USING btree (eleve_id);


-- Name: idx_eleves_actif; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_eleves_actif ON public.eleves USING btree (actif);


-- Name: idx_eleves_annee_scolaire; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_eleves_annee_scolaire ON public.eleves USING btree (annee_scolaire);


-- Name: idx_eleves_archived; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_eleves_archived ON public.eleves USING btree (archived, organisation_id);


-- Name: idx_eleves_classe; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_eleves_classe ON public.eleves USING btree (classe_id);


-- Name: idx_eleves_nom; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_eleves_nom ON public.eleves USING btree (nom, prenom);


-- Name: idx_eleves_organisation; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_eleves_organisation ON public.eleves USING btree (organisation_id);


-- Name: idx_eleves_reinscrit; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_eleves_reinscrit ON public.eleves USING btree (reinscrit_annee_suivante) WHERE (reinscrit_annee_suivante = true);


-- Name: idx_eleves_statut_eleve; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_eleves_statut_eleve ON public.eleves USING btree (statut_eleve);


-- Name: idx_eleves_tuteur_phone; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_eleves_tuteur_phone ON public.eleves USING btree (telephone_tuteur);


-- Name: idx_evaluations_arabe_classe; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_evaluations_arabe_classe ON public.evaluations_arabe USING btree (classe_id);


-- Name: idx_evaluations_arabe_date; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_evaluations_arabe_date ON public.evaluations_arabe USING btree (date_evaluation DESC);


-- Name: idx_evaluations_arabe_eleve; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_evaluations_arabe_eleve ON public.evaluations_arabe USING btree (eleve_id);


-- Name: idx_evaluations_arabe_org; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_evaluations_arabe_org ON public.evaluations_arabe USING btree (organisation_id);


-- Name: idx_evaluations_arabe_prof; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_evaluations_arabe_prof ON public.evaluations_arabe USING btree (professeur_id);


-- Name: idx_historique_action_type; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_historique_action_type ON public.historique_actions_admin USING btree (action_type);


-- Name: idx_historique_admin_user; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_historique_admin_user ON public.historique_actions_admin USING btree (admin_user_id);


-- Name: idx_historique_created_at; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_historique_created_at ON public.historique_actions_admin USING btree (created_at DESC);


-- Name: idx_inscriptions_classe_id; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_inscriptions_classe_id ON public.inscriptions USING btree (classe_id);


-- Name: idx_inscriptions_date; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_inscriptions_date ON public.inscriptions USING btree (created_at DESC);


-- Name: idx_inscriptions_organisation; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_inscriptions_organisation ON public.inscriptions USING btree (organisation_id);


-- Name: idx_inscriptions_statut; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_inscriptions_statut ON public.inscriptions USING btree (statut);


-- Name: idx_justifications_eleve; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_justifications_eleve ON public.justifications USING btree (eleve_id);


-- Name: idx_justifications_organisation; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_justifications_organisation ON public.justifications USING btree (organisation_id);


-- Name: idx_justifications_parent; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_justifications_parent ON public.justifications USING btree (parent_account_id);


-- Name: idx_justifications_presence; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_justifications_presence ON public.justifications USING btree (presence_id);


-- Name: idx_justifications_statut; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_justifications_statut ON public.justifications USING btree (statut);


-- Name: idx_messages_destinataire; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_messages_destinataire ON public.messages USING btree (destinataire_account_id);


-- Name: idx_messages_eleve; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_messages_eleve ON public.messages USING btree (eleve_id);


-- Name: idx_messages_expediteur; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_messages_expediteur ON public.messages USING btree (expediteur_account_id);


-- Name: idx_messages_non_lu; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_messages_non_lu ON public.messages USING btree (destinataire_account_id, lu) WHERE (lu = false);


-- Name: idx_messages_organisation; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_messages_organisation ON public.messages USING btree (organisation_id);


-- Name: idx_messages_parent; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_messages_parent ON public.messages USING btree (parent_message_id);


-- Name: idx_notes_admin_eleves_eleve_id; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_notes_admin_eleves_eleve_id ON public.notes_admin_eleves USING btree (eleve_id);


-- Name: idx_notes_admin_eleves_organisation_id; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_notes_admin_eleves_organisation_id ON public.notes_admin_eleves USING btree (organisation_id);


-- Name: idx_notification_subscriptions_actif; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_notification_subscriptions_actif ON public.notification_subscriptions USING btree (actif) WHERE (actif = true);


-- Name: idx_notification_subscriptions_user_id; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_notification_subscriptions_user_id ON public.notification_subscriptions USING btree (user_id);


-- Name: idx_parametres_cle; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_parametres_cle ON public.parametres_systeme USING btree (cle);


-- Name: idx_parent_eleves_actif; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_parent_eleves_actif ON public.parent_eleves USING btree (actif) WHERE (actif = true);


-- Name: idx_parent_eleves_eleve; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_parent_eleves_eleve ON public.parent_eleves USING btree (eleve_id);


-- Name: idx_parent_eleves_organisation; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_parent_eleves_organisation ON public.parent_eleves USING btree (organisation_id);


-- Name: idx_parent_eleves_parent; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_parent_eleves_parent ON public.parent_eleves USING btree (parent_account_id);


-- Name: idx_points_date; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_points_date ON public.points_comportement USING btree (date DESC);


-- Name: idx_points_eleve; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_points_eleve ON public.points_comportement USING btree (eleve_id);


-- Name: idx_presences_annee; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_presences_annee ON public.presences USING btree (annee_scolaire, eleve_id);


-- Name: idx_presences_classe; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_presences_classe ON public.presences USING btree (classe_id);


-- Name: idx_presences_classe_id; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_presences_classe_id ON public.presences USING btree (classe_id);


-- Name: idx_presences_date; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_presences_date ON public.presences USING btree (date DESC);


-- Name: idx_presences_date_classe; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_presences_date_classe ON public.presences USING btree (date, classe_id);


-- Name: idx_presences_eleve; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_presences_eleve ON public.presences USING btree (eleve_id);


-- Name: idx_presences_organisation; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_presences_organisation ON public.presences USING btree (organisation_id);


-- Name: idx_presences_statut; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_presences_statut ON public.presences USING btree (statut);


-- Name: idx_prises_en_charge_eleve; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_prises_en_charge_eleve ON public.prises_en_charge USING btree (eleve_id);


-- Name: idx_prises_en_charge_organisation; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_prises_en_charge_organisation ON public.prises_en_charge USING btree (organisation_id);


-- Name: idx_prises_en_charge_parent; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_prises_en_charge_parent ON public.prises_en_charge USING btree (parent_responsable_id);


-- Name: idx_prises_en_charge_statut; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_prises_en_charge_statut ON public.prises_en_charge USING btree (statut);


-- Name: idx_professeur_accounts_organisation; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_professeur_accounts_organisation ON public.professeur_accounts USING btree (organisation_id);


-- Name: idx_professeur_accounts_prise_en_charge; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_professeur_accounts_prise_en_charge ON public.professeur_accounts USING btree (accepte_prise_en_charge) WHERE (accepte_prise_en_charge = true);


-- Name: idx_professeur_accounts_professeur_id; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_professeur_accounts_professeur_id ON public.professeur_accounts USING btree (professeur_id) WHERE (professeur_id IS NOT NULL);


-- Name: idx_professeur_accounts_role; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_professeur_accounts_role ON public.professeur_accounts USING btree (role);


-- Name: idx_professeur_accounts_user_id; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_professeur_accounts_user_id ON public.professeur_accounts USING btree (user_id);


-- Name: idx_professeurs_organisation; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_professeurs_organisation ON public.professeurs USING btree (organisation_id);


-- Name: idx_punitions_annee; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_punitions_annee ON public.punitions USING btree (annee_scolaire, eleve_id);


-- Name: idx_punitions_eleve; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_punitions_eleve ON public.punitions USING btree (eleve_id, date_punition DESC);


-- Name: idx_punitions_organisation; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_punitions_organisation ON public.punitions USING btree (organisation_id);


-- Name: idx_punitions_statut; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_punitions_statut ON public.punitions USING btree (statut, date_punition DESC);


-- Name: idx_recitations_annee; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_recitations_annee ON public.recitations_coran USING btree (annee_scolaire, eleve_id);


-- Name: idx_recitations_classe; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_recitations_classe ON public.recitations_coran USING btree (classe_id, date_recitation DESC);


-- Name: idx_recitations_eleve; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_recitations_eleve ON public.recitations_coran USING btree (eleve_id, date_recitation DESC);


-- Name: idx_recitations_organisation; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_recitations_organisation ON public.recitations_coran USING btree (organisation_id);


-- Name: idx_recitations_professeur; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_recitations_professeur ON public.recitations_coran USING btree (professeur_id, date_recitation DESC);


-- Name: idx_recitations_sourate_debut; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_recitations_sourate_debut ON public.recitations_coran USING btree (eleve_id, sourate_debut_numero, sourate_fin_numero DESC);


-- Name: idx_recitations_sourate_fin; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_recitations_sourate_fin ON public.recitations_coran USING btree (eleve_id, sourate_fin_numero, verset_fin DESC);


-- Name: idx_sessions_cours_classe; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_sessions_cours_classe ON public.sessions_cours USING btree (classe_id);


-- Name: idx_sessions_cours_date; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_sessions_cours_date ON public.sessions_cours USING btree (date);


-- Name: idx_sessions_cours_prof_date; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_sessions_cours_prof_date ON public.sessions_cours USING btree (professeur_id, date);


-- Name: idx_sessions_cours_professeur; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_sessions_cours_professeur ON public.sessions_cours USING btree (professeur_id);


-- Name: idx_sessions_cours_unique; Type: INDEX; Schema: public; Owner: -

CREATE UNIQUE INDEX IF NOT EXISTS idx_sessions_cours_unique ON public.sessions_cours USING btree (professeur_id, classe_id, date) WHERE ((statut)::text <> 'annule'::text);


-- Name: idx_sessions_organisation; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_sessions_organisation ON public.sessions_cours USING btree (organisation_id);


-- Name: idx_solde_points_organisation; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_solde_points_organisation ON public.solde_points_eleves USING btree (organisation_id);


-- Name: idx_users_email; Type: INDEX; Schema: public; Owner: -

CREATE INDEX IF NOT EXISTS idx_users_email ON public.users USING btree (email);


-- Name: professeur_accounts auto_link_professeur_id_on_insert; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER auto_link_professeur_id_on_insert BEFORE INSERT ON public.professeur_accounts FOR EACH ROW EXECUTE FUNCTION public.link_professeur_id();


-- Name: professeur_accounts auto_link_professeur_id_on_update; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER auto_link_professeur_id_on_update BEFORE UPDATE ON public.professeur_accounts FOR EACH ROW WHEN (((old.professeur_id IS NULL) AND (((new.role)::text = 'professeur'::text) OR ('professeur'::text = ANY (new.roles))))) EXECUTE FUNCTION public.link_professeur_id();


-- Name: devoirs devoirs_updated_at; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER devoirs_updated_at BEFORE UPDATE ON public.devoirs FOR EACH ROW EXECUTE FUNCTION public.update_devoirs_updated_at();


-- Name: justifications justifications_updated_at; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER justifications_updated_at BEFORE UPDATE ON public.justifications FOR EACH ROW EXECUTE FUNCTION public.update_parent_eleves_updated_at();


-- Name: parent_eleves parent_eleves_updated_at; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER parent_eleves_updated_at BEFORE UPDATE ON public.parent_eleves FOR EACH ROW EXECUTE FUNCTION public.update_parent_eleves_updated_at();


-- Name: sessions_cours sessions_cours_updated_at; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER sessions_cours_updated_at BEFORE UPDATE ON public.sessions_cours FOR EACH ROW EXECUTE FUNCTION public.update_sessions_cours_updated_at();


-- Name: notes_admin_eleves set_updated_at_notes_admin_eleves; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER set_updated_at_notes_admin_eleves BEFORE UPDATE ON public.notes_admin_eleves FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- Name: professeur_accounts set_updated_at_professeur_accounts; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER set_updated_at_professeur_accounts BEFORE UPDATE ON public.professeur_accounts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- Name: eleves trigger_auto_assign_organisation_eleve; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER trigger_auto_assign_organisation_eleve BEFORE INSERT OR UPDATE ON public.eleves FOR EACH ROW EXECUTE FUNCTION public.auto_assign_organisation();


-- Name: inscriptions trigger_auto_assign_organisation_inscription; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER trigger_auto_assign_organisation_inscription BEFORE INSERT OR UPDATE ON public.inscriptions FOR EACH ROW EXECUTE FUNCTION public.auto_assign_organisation();


-- Name: affectations_profs_classes trigger_auto_org_affectations; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER trigger_auto_org_affectations BEFORE INSERT OR UPDATE ON public.affectations_profs_classes FOR EACH ROW EXECUTE FUNCTION public.auto_assign_org_from_classe();


-- Name: deductions_points trigger_auto_org_deductions; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER trigger_auto_org_deductions BEFORE INSERT OR UPDATE ON public.deductions_points FOR EACH ROW EXECUTE FUNCTION public.auto_assign_org_from_eleve();


-- Name: justifications trigger_auto_org_justifications; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER trigger_auto_org_justifications BEFORE INSERT OR UPDATE ON public.justifications FOR EACH ROW EXECUTE FUNCTION public.auto_assign_org_from_eleve();


-- Name: parent_eleves trigger_auto_org_parent_eleves; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER trigger_auto_org_parent_eleves BEFORE INSERT OR UPDATE ON public.parent_eleves FOR EACH ROW EXECUTE FUNCTION public.auto_assign_org_from_eleve();


-- Name: presences trigger_auto_org_presences; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER trigger_auto_org_presences BEFORE INSERT OR UPDATE ON public.presences FOR EACH ROW EXECUTE FUNCTION public.auto_assign_org_from_eleve();


-- Name: prises_en_charge trigger_auto_org_prises_en_charge; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER trigger_auto_org_prises_en_charge BEFORE INSERT OR UPDATE ON public.prises_en_charge FOR EACH ROW EXECUTE FUNCTION public.auto_assign_org_from_eleve();


-- Name: punitions trigger_auto_org_punitions; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER trigger_auto_org_punitions BEFORE INSERT OR UPDATE ON public.punitions FOR EACH ROW EXECUTE FUNCTION public.auto_assign_org_from_eleve();


-- Name: recitations_coran trigger_auto_org_recitations; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER trigger_auto_org_recitations BEFORE INSERT OR UPDATE ON public.recitations_coran FOR EACH ROW EXECUTE FUNCTION public.auto_assign_org_from_eleve();


-- Name: sessions_cours trigger_auto_org_sessions; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER trigger_auto_org_sessions BEFORE INSERT OR UPDATE ON public.sessions_cours FOR EACH ROW EXECUTE FUNCTION public.auto_assign_org_from_classe();


-- Name: solde_points_eleves trigger_auto_org_solde; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER trigger_auto_org_solde BEFORE INSERT OR UPDATE ON public.solde_points_eleves FOR EACH ROW EXECUTE FUNCTION public.auto_assign_org_from_eleve();


-- Name: motifs_comportement trigger_bareme_updated_at; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER trigger_bareme_updated_at BEFORE UPDATE ON public.motifs_comportement FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();


-- Name: deductions_points trigger_deductions_updated_at; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER trigger_deductions_updated_at BEFORE UPDATE ON public.deductions_points FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();


-- Name: evaluations_arabe trigger_evaluations_arabe_updated_at; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER trigger_evaluations_arabe_updated_at BEFORE UPDATE ON public.evaluations_arabe FOR EACH ROW EXECUTE FUNCTION public.update_evaluations_arabe_updated_at();


-- Name: punitions trigger_punitions_updated_at; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER trigger_punitions_updated_at BEFORE UPDATE ON public.punitions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();


-- Name: recitations_coran trigger_recitations_updated_at; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER trigger_recitations_updated_at BEFORE UPDATE ON public.recitations_coran FOR EACH ROW EXECUTE FUNCTION public.update_recitations_updated_at();


-- Name: solde_points_eleves trigger_solde_updated_at; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER trigger_solde_updated_at BEFORE UPDATE ON public.solde_points_eleves FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();


-- Name: notification_subscriptions trigger_update_notification_subscriptions_timestamp; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER trigger_update_notification_subscriptions_timestamp BEFORE UPDATE ON public.notification_subscriptions FOR EACH ROW EXECUTE FUNCTION public.update_notification_subscriptions_updated_at();


-- Name: prises_en_charge trigger_update_prises_en_charge_updated_at; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER trigger_update_prises_en_charge_updated_at BEFORE UPDATE ON public.prises_en_charge FOR EACH ROW EXECUTE FUNCTION public.update_prises_en_charge_updated_at();


-- Name: deductions_points trigger_update_solde_apres_deduction; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER trigger_update_solde_apres_deduction AFTER INSERT ON public.deductions_points FOR EACH ROW EXECUTE FUNCTION public.update_solde_apres_deduction();


-- Name: classes update_classes_updated_at; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER update_classes_updated_at BEFORE UPDATE ON public.classes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- Name: eleves update_eleves_updated_at; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER update_eleves_updated_at BEFORE UPDATE ON public.eleves FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- Name: inscriptions update_inscriptions_updated_at; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER update_inscriptions_updated_at BEFORE UPDATE ON public.inscriptions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- Name: presences update_presences_updated_at; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER update_presences_updated_at BEFORE UPDATE ON public.presences FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- Name: professeurs update_professeurs_updated_at; Type: TRIGGER; Schema: public; Owner: -

CREATE TRIGGER update_professeurs_updated_at BEFORE UPDATE ON public.professeurs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- Name: affectations_profs_classes affectations_profs_classes_classe_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.affectations_profs_classes
    ADD CONSTRAINT affectations_profs_classes_classe_id_fkey FOREIGN KEY (classe_id) REFERENCES public.classes(id) ON DELETE CASCADE;


-- Name: affectations_profs_classes affectations_profs_classes_organisation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.affectations_profs_classes
    ADD CONSTRAINT affectations_profs_classes_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id);


-- Name: affectations_profs_classes affectations_profs_classes_professeur_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.affectations_profs_classes
    ADD CONSTRAINT affectations_profs_classes_professeur_id_fkey FOREIGN KEY (professeur_id) REFERENCES public.professeurs(id) ON DELETE CASCADE;


-- Name: motifs_comportement bareme_comportement_organisation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.motifs_comportement
    ADD CONSTRAINT bareme_comportement_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id);


-- Name: classes classes_organisation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.classes
    ADD CONSTRAINT classes_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id);


-- Name: deductions_points deductions_points_bareme_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.deductions_points
    ADD CONSTRAINT deductions_points_bareme_id_fkey FOREIGN KEY (motif_id) REFERENCES public.motifs_comportement(id) ON DELETE SET NULL;


-- Name: deductions_points deductions_points_classe_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.deductions_points
    ADD CONSTRAINT deductions_points_classe_id_fkey FOREIGN KEY (classe_id) REFERENCES public.classes(id) ON DELETE RESTRICT;


-- Name: deductions_points deductions_points_eleve_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.deductions_points
    ADD CONSTRAINT deductions_points_eleve_id_fkey FOREIGN KEY (eleve_id) REFERENCES public.eleves(id) ON DELETE CASCADE;


-- Name: deductions_points deductions_points_organisation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.deductions_points
    ADD CONSTRAINT deductions_points_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id);


-- Name: deductions_points deductions_points_professeur_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.deductions_points
    ADD CONSTRAINT deductions_points_professeur_id_fkey FOREIGN KEY (professeur_id) REFERENCES public.professeurs(id) ON DELETE RESTRICT;


-- Name: devoirs devoirs_classe_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.devoirs
    ADD CONSTRAINT devoirs_classe_id_fkey FOREIGN KEY (classe_id) REFERENCES public.classes(id) ON DELETE CASCADE;


-- Name: devoirs devoirs_eleve_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.devoirs
    ADD CONSTRAINT devoirs_eleve_id_fkey FOREIGN KEY (eleve_id) REFERENCES public.eleves(id) ON DELETE CASCADE;


-- Name: devoirs devoirs_organisation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.devoirs
    ADD CONSTRAINT devoirs_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id) ON DELETE CASCADE;


-- Name: devoirs_vus devoirs_vus_devoir_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.devoirs_vus
    ADD CONSTRAINT devoirs_vus_devoir_id_fkey FOREIGN KEY (devoir_id) REFERENCES public.devoirs(id) ON DELETE CASCADE;


-- Name: devoirs_vus devoirs_vus_eleve_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.devoirs_vus
    ADD CONSTRAINT devoirs_vus_eleve_id_fkey FOREIGN KEY (eleve_id) REFERENCES public.eleves(id) ON DELETE CASCADE;


-- Name: eleves eleves_classe_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.eleves
    ADD CONSTRAINT eleves_classe_id_fkey FOREIGN KEY (classe_id) REFERENCES public.classes(id) ON DELETE SET NULL;


-- Name: eleves eleves_organisation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.eleves
    ADD CONSTRAINT eleves_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id);


-- Name: evaluations_arabe evaluations_arabe_classe_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.evaluations_arabe
    ADD CONSTRAINT evaluations_arabe_classe_id_fkey FOREIGN KEY (classe_id) REFERENCES public.classes(id) ON DELETE CASCADE;


-- Name: evaluations_arabe evaluations_arabe_eleve_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.evaluations_arabe
    ADD CONSTRAINT evaluations_arabe_eleve_id_fkey FOREIGN KEY (eleve_id) REFERENCES public.eleves(id) ON DELETE CASCADE;


-- Name: evaluations_arabe evaluations_arabe_organisation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.evaluations_arabe
    ADD CONSTRAINT evaluations_arabe_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id) ON DELETE CASCADE;


-- Name: evaluations_arabe evaluations_arabe_professeur_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.evaluations_arabe
    ADD CONSTRAINT evaluations_arabe_professeur_id_fkey FOREIGN KEY (professeur_id) REFERENCES public.professeurs(id) ON DELETE CASCADE;


-- Name: inscriptions inscriptions_classe_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.inscriptions
    ADD CONSTRAINT inscriptions_classe_id_fkey FOREIGN KEY (classe_id) REFERENCES public.classes(id) ON DELETE SET NULL;


-- Name: inscriptions inscriptions_eleve_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.inscriptions
    ADD CONSTRAINT inscriptions_eleve_id_fkey FOREIGN KEY (eleve_id) REFERENCES public.eleves(id) ON DELETE SET NULL;


-- Name: inscriptions inscriptions_organisation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.inscriptions
    ADD CONSTRAINT inscriptions_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id);


-- Name: justifications justifications_eleve_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.justifications
    ADD CONSTRAINT justifications_eleve_id_fkey FOREIGN KEY (eleve_id) REFERENCES public.eleves(id);


-- Name: justifications justifications_organisation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.justifications
    ADD CONSTRAINT justifications_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id);


-- Name: justifications justifications_parent_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.justifications
    ADD CONSTRAINT justifications_parent_account_id_fkey FOREIGN KEY (parent_account_id) REFERENCES public.professeur_accounts(id);


-- Name: justifications justifications_presence_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.justifications
    ADD CONSTRAINT justifications_presence_id_fkey FOREIGN KEY (presence_id) REFERENCES public.presences(id) ON DELETE CASCADE;


-- Name: justifications justifications_valideur_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.justifications
    ADD CONSTRAINT justifications_valideur_id_fkey FOREIGN KEY (valideur_id) REFERENCES public.professeur_accounts(id);


-- Name: messages messages_classe_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_classe_id_fkey FOREIGN KEY (classe_id) REFERENCES public.classes(id);


-- Name: messages messages_destinataire_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_destinataire_account_id_fkey FOREIGN KEY (destinataire_account_id) REFERENCES public.professeur_accounts(id);


-- Name: messages messages_eleve_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_eleve_id_fkey FOREIGN KEY (eleve_id) REFERENCES public.eleves(id);


-- Name: messages messages_expediteur_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_expediteur_account_id_fkey FOREIGN KEY (expediteur_account_id) REFERENCES public.professeur_accounts(id);


-- Name: messages messages_organisation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id);


-- Name: messages messages_parent_message_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_parent_message_id_fkey FOREIGN KEY (parent_message_id) REFERENCES public.messages(id);


-- Name: notes_admin_eleves notes_admin_eleves_admin_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.notes_admin_eleves
    ADD CONSTRAINT notes_admin_eleves_admin_account_id_fkey FOREIGN KEY (admin_account_id) REFERENCES public.professeur_accounts(id) ON DELETE CASCADE;


-- Name: notes_admin_eleves notes_admin_eleves_eleve_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.notes_admin_eleves
    ADD CONSTRAINT notes_admin_eleves_eleve_id_fkey FOREIGN KEY (eleve_id) REFERENCES public.eleves(id) ON DELETE CASCADE;


-- Name: notes_admin_eleves notes_admin_eleves_organisation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.notes_admin_eleves
    ADD CONSTRAINT notes_admin_eleves_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id) ON DELETE CASCADE;


-- Name: parent_eleves parent_eleves_eleve_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.parent_eleves
    ADD CONSTRAINT parent_eleves_eleve_id_fkey FOREIGN KEY (eleve_id) REFERENCES public.eleves(id) ON DELETE CASCADE;


-- Name: parent_eleves parent_eleves_organisation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.parent_eleves
    ADD CONSTRAINT parent_eleves_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id);


-- Name: parent_eleves parent_eleves_parent_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.parent_eleves
    ADD CONSTRAINT parent_eleves_parent_account_id_fkey FOREIGN KEY (parent_account_id) REFERENCES public.professeur_accounts(id) ON DELETE CASCADE;


-- Name: points_comportement points_comportement_eleve_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.points_comportement
    ADD CONSTRAINT points_comportement_eleve_id_fkey FOREIGN KEY (eleve_id) REFERENCES public.eleves(id) ON DELETE CASCADE;


-- Name: points_comportement points_comportement_professeur_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.points_comportement
    ADD CONSTRAINT points_comportement_professeur_id_fkey FOREIGN KEY (professeur_id) REFERENCES public.professeurs(id) ON DELETE SET NULL;


-- Name: presences presences_classe_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.presences
    ADD CONSTRAINT presences_classe_id_fkey FOREIGN KEY (classe_id) REFERENCES public.classes(id) ON DELETE CASCADE;


-- Name: presences presences_eleve_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.presences
    ADD CONSTRAINT presences_eleve_id_fkey FOREIGN KEY (eleve_id) REFERENCES public.eleves(id) ON DELETE CASCADE;


-- Name: presences presences_organisation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.presences
    ADD CONSTRAINT presences_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id);


-- Name: presences presences_professeur_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.presences
    ADD CONSTRAINT presences_professeur_id_fkey FOREIGN KEY (professeur_id) REFERENCES public.professeurs(id) ON DELETE SET NULL;


-- Name: prises_en_charge prises_en_charge_eleve_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.prises_en_charge
    ADD CONSTRAINT prises_en_charge_eleve_id_fkey FOREIGN KEY (eleve_id) REFERENCES public.eleves(id) ON DELETE CASCADE;


-- Name: prises_en_charge prises_en_charge_organisation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.prises_en_charge
    ADD CONSTRAINT prises_en_charge_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id);


-- Name: prises_en_charge prises_en_charge_parent_eleve_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.prises_en_charge
    ADD CONSTRAINT prises_en_charge_parent_eleve_id_fkey FOREIGN KEY (parent_eleve_id) REFERENCES public.eleves(id);


-- Name: prises_en_charge prises_en_charge_parent_responsable_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.prises_en_charge
    ADD CONSTRAINT prises_en_charge_parent_responsable_id_fkey FOREIGN KEY (parent_responsable_id) REFERENCES public.professeur_accounts(id) ON DELETE CASCADE;


-- Name: professeur_accounts professeur_accounts_organisation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.professeur_accounts
    ADD CONSTRAINT professeur_accounts_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id);


-- Name: professeur_accounts professeur_accounts_professeur_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.professeur_accounts
    ADD CONSTRAINT professeur_accounts_professeur_id_fkey FOREIGN KEY (professeur_id) REFERENCES public.professeurs(id) ON DELETE CASCADE;


-- Name: professeurs professeurs_organisation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.professeurs
    ADD CONSTRAINT professeurs_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id);


-- Name: punitions punitions_deduction_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.punitions
    ADD CONSTRAINT punitions_deduction_id_fkey FOREIGN KEY (deduction_id) REFERENCES public.deductions_points(id) ON DELETE SET NULL;


-- Name: punitions punitions_eleve_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.punitions
    ADD CONSTRAINT punitions_eleve_id_fkey FOREIGN KEY (eleve_id) REFERENCES public.eleves(id) ON DELETE CASCADE;


-- Name: punitions punitions_organisation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.punitions
    ADD CONSTRAINT punitions_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id);


-- Name: recitations_coran recitations_coran_classe_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.recitations_coran
    ADD CONSTRAINT recitations_coran_classe_id_fkey FOREIGN KEY (classe_id) REFERENCES public.classes(id) ON DELETE RESTRICT;


-- Name: recitations_coran recitations_coran_eleve_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.recitations_coran
    ADD CONSTRAINT recitations_coran_eleve_id_fkey FOREIGN KEY (eleve_id) REFERENCES public.eleves(id) ON DELETE CASCADE;


-- Name: recitations_coran recitations_coran_organisation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.recitations_coran
    ADD CONSTRAINT recitations_coran_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id);


-- Name: recitations_coran recitations_coran_professeur_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.recitations_coran
    ADD CONSTRAINT recitations_coran_professeur_id_fkey FOREIGN KEY (professeur_id) REFERENCES public.professeurs(id) ON DELETE RESTRICT;


-- Name: sessions_cours sessions_cours_classe_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.sessions_cours
    ADD CONSTRAINT sessions_cours_classe_id_fkey FOREIGN KEY (classe_id) REFERENCES public.classes(id) ON DELETE CASCADE;


-- Name: sessions_cours sessions_cours_organisation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.sessions_cours
    ADD CONSTRAINT sessions_cours_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id);


-- Name: sessions_cours sessions_cours_professeur_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.sessions_cours
    ADD CONSTRAINT sessions_cours_professeur_id_fkey FOREIGN KEY (professeur_id) REFERENCES public.professeurs(id) ON DELETE CASCADE;


-- Name: solde_points_eleves solde_points_eleves_eleve_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.solde_points_eleves
    ADD CONSTRAINT solde_points_eleves_eleve_id_fkey FOREIGN KEY (eleve_id) REFERENCES public.eleves(id) ON DELETE CASCADE;


-- Name: solde_points_eleves solde_points_eleves_organisation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public.solde_points_eleves
    ADD CONSTRAINT solde_points_eleves_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id);


-- Name: affectations_profs_classes; Type: ROW SECURITY; Schema: public; Owner: -

ALTER TABLE public.affectations_profs_classes ENABLE ROW LEVEL SECURITY;

-- Name: devoirs_vus; Type: ROW SECURITY; Schema: public; Owner: -

ALTER TABLE public.devoirs_vus ENABLE ROW LEVEL SECURITY;

-- Name: evaluations_arabe; Type: ROW SECURITY; Schema: public; Owner: -

ALTER TABLE public.evaluations_arabe ENABLE ROW LEVEL SECURITY;

-- Name: messages; Type: ROW SECURITY; Schema: public; Owner: -

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- Name: notes_admin_eleves; Type: ROW SECURITY; Schema: public; Owner: -

ALTER TABLE public.notes_admin_eleves ENABLE ROW LEVEL SECURITY;


\unrestrict T69aPWevV17ws2oI4lFPurwW5XFLPYw1Hrux2CFnfzocLMHUSuF7zAvCJzssFgy

