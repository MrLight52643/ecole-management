export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      affectations_profs_classes: {
        Row: {
          actif: boolean | null
          classe_id: string
          created_at: string | null
          date_debut: string
          date_fin: string | null
          id: string
          organisation_id: string | null
          professeur_id: string
        }
        Insert: {
          actif?: boolean | null
          classe_id: string
          created_at?: string | null
          date_debut?: string
          date_fin?: string | null
          id?: string
          organisation_id?: string | null
          professeur_id: string
        }
        Update: {
          actif?: boolean | null
          classe_id?: string
          created_at?: string | null
          date_debut?: string
          date_fin?: string | null
          id?: string
          organisation_id?: string | null
          professeur_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "affectations_profs_classes_classe_id_fkey"
            columns: ["classe_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affectations_profs_classes_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affectations_profs_classes_professeur_id_fkey"
            columns: ["professeur_id"]
            isOneToOne: false
            referencedRelation: "professeurs"
            referencedColumns: ["id"]
          },
        ]
      }
      absences_prevues: {
        Row: {
          classe_id: string
          created_at: string
          date: string
          date_demande: string
          date_traitement: string | null
          eleve_id: string
          id: string
          motif: string
          organisation_id: string | null
          parent_account_id: string
          presence_id: string | null
          remarque: string | null
          statut: string
          updated_at: string
          valideur_id: string | null
        }
        Insert: {
          classe_id: string
          created_at?: string
          date: string
          date_demande?: string
          date_traitement?: string | null
          eleve_id: string
          id?: string
          motif: string
          organisation_id?: string | null
          parent_account_id: string
          presence_id?: string | null
          remarque?: string | null
          statut?: string
          updated_at?: string
          valideur_id?: string | null
        }
        Update: {
          classe_id?: string
          created_at?: string
          date?: string
          date_demande?: string
          date_traitement?: string | null
          eleve_id?: string
          id?: string
          motif?: string
          organisation_id?: string | null
          parent_account_id?: string
          presence_id?: string | null
          remarque?: string | null
          statut?: string
          updated_at?: string
          valideur_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "absences_prevues_classe_id_fkey"
            columns: ["classe_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "absences_prevues_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "absences_prevues_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "absences_prevues_parent_account_id_fkey"
            columns: ["parent_account_id"]
            isOneToOne: false
            referencedRelation: "professeur_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "absences_prevues_presence_id_fkey"
            columns: ["presence_id"]
            isOneToOne: false
            referencedRelation: "presences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "absences_prevues_valideur_id_fkey"
            columns: ["valideur_id"]
            isOneToOne: false
            referencedRelation: "professeur_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      bilan_periodes: {
        Row: {
          classe_id: string
          created_at: string
          cree_par: string | null
          grille: Json | null
          id: string
          organisation_id: string | null
          ouvert: boolean
          titre: string
        }
        Insert: {
          classe_id: string
          created_at?: string
          cree_par?: string | null
          grille?: Json | null
          id?: string
          organisation_id?: string | null
          ouvert?: boolean
          titre: string
        }
        Update: {
          classe_id?: string
          created_at?: string
          cree_par?: string | null
          grille?: Json | null
          id?: string
          organisation_id?: string | null
          ouvert?: boolean
          titre?: string
        }
        Relationships: []
      }
      bilan_versions: {
        Row: {
          bilan_id: string
          contenu: Json
          id: string
          numero: number
          valide_le: string
          valide_par: string | null
        }
        Insert: {
          bilan_id: string
          contenu: Json
          id?: string
          numero: number
          valide_le?: string
          valide_par?: string | null
        }
        Update: {
          bilan_id?: string
          contenu?: Json
          id?: string
          numero?: number
          valide_le?: string
          valide_par?: string | null
        }
        Relationships: []
      }
      bilans: {
        Row: {
          contenu: Json
          created_at: string
          eleve_id: string
          id: string
          modifie_par: string | null
          periode_id: string
          statut: string
          updated_at: string
        }
        Insert: {
          contenu: Json
          created_at?: string
          eleve_id: string
          id?: string
          modifie_par?: string | null
          periode_id: string
          statut?: string
          updated_at?: string
        }
        Update: {
          contenu?: Json
          created_at?: string
          eleve_id?: string
          id?: string
          modifie_par?: string | null
          periode_id?: string
          statut?: string
          updated_at?: string
        }
        Relationships: []
      }
      classes: {
        Row: {
          actif: boolean | null
          capacite_max: number | null
          created_at: string | null
          description: string | null
          horaire_debut: string | null
          horaire_fin: string | null
          horaires_par_jour: Json | null
          id: string
          jours_semaine: string[] | null
          niveau: string | null
          nom: string
          organisation_id: string | null
          poeme_seance_id: string | null
          sens_palier1: string | null
          updated_at: string | null
        }
        Insert: {
          actif?: boolean | null
          capacite_max?: number | null
          created_at?: string | null
          description?: string | null
          horaire_debut?: string | null
          horaire_fin?: string | null
          horaires_par_jour?: Json | null
          id?: string
          jours_semaine?: string[] | null
          niveau?: string | null
          nom: string
          organisation_id?: string | null
          poeme_seance_id?: string | null
          sens_palier1?: string | null
          updated_at?: string | null
        }
        Update: {
          actif?: boolean | null
          capacite_max?: number | null
          created_at?: string | null
          description?: string | null
          horaire_debut?: string | null
          horaire_fin?: string | null
          horaires_par_jour?: Json | null
          id?: string
          jours_semaine?: string[] | null
          niveau?: string | null
          nom?: string
          organisation_id?: string | null
          poeme_seance_id?: string | null
          sens_palier1?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "classes_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      controles: {
        Row: {
          classe_id: string
          config_matieres: Json
          created_at: string
          cree_par: string | null
          date_controle: string
          id: string
          matieres: string[]
          organisation_id: string | null
          titre: string | null
          updated_at: string
          visible: boolean
        }
        Insert: {
          classe_id: string
          config_matieres?: Json
          created_at?: string
          cree_par?: string | null
          date_controle?: string
          id?: string
          matieres: string[]
          organisation_id?: string | null
          titre?: string | null
          updated_at?: string
          visible?: boolean
        }
        Update: {
          classe_id?: string
          config_matieres?: Json
          created_at?: string
          cree_par?: string | null
          date_controle?: string
          id?: string
          matieres?: string[]
          organisation_id?: string | null
          titre?: string | null
          updated_at?: string
          visible?: boolean
        }
        Relationships: []
      }
      deductions_points: {
        Row: {
          annee_scolaire: string | null
          classe_id: string
          created_at: string | null
          date_deduction: string
          eleve_id: string
          id: string
          motif: string
          motif_id: string | null
          organisation_id: string | null
          points_deduits: number
          professeur_id: string
          punition: string | null
          remarque: string | null
          updated_at: string | null
        }
        Insert: {
          annee_scolaire?: string | null
          classe_id: string
          created_at?: string | null
          date_deduction?: string
          eleve_id: string
          id?: string
          motif: string
          motif_id?: string | null
          organisation_id?: string | null
          points_deduits: number
          professeur_id: string
          punition?: string | null
          remarque?: string | null
          updated_at?: string | null
        }
        Update: {
          annee_scolaire?: string | null
          classe_id?: string
          created_at?: string | null
          date_deduction?: string
          eleve_id?: string
          id?: string
          motif?: string
          motif_id?: string | null
          organisation_id?: string | null
          points_deduits?: number
          professeur_id?: string
          punition?: string | null
          remarque?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deductions_points_bareme_id_fkey"
            columns: ["motif_id"]
            isOneToOne: false
            referencedRelation: "motifs_comportement"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deductions_points_classe_id_fkey"
            columns: ["classe_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deductions_points_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deductions_points_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_anciens_eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deductions_points_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_eleves_a_reinscrire"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deductions_points_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deductions_points_professeur_id_fkey"
            columns: ["professeur_id"]
            isOneToOne: false
            referencedRelation: "professeurs"
            referencedColumns: ["id"]
          },
        ]
      }
      devoirs: {
        Row: {
          classe_id: string | null
          created_at: string
          created_by: string
          deadline: string | null
          description: string | null
          eleve_id: string | null
          id: string
          note: string | null
          organisation_id: string
          titre: string
          updated_at: string
        }
        Insert: {
          classe_id?: string | null
          created_at?: string
          created_by: string
          deadline?: string | null
          description?: string | null
          eleve_id?: string | null
          id?: string
          note?: string | null
          organisation_id: string
          titre: string
          updated_at?: string
        }
        Update: {
          classe_id?: string | null
          created_at?: string
          created_by?: string
          deadline?: string | null
          description?: string | null
          eleve_id?: string | null
          id?: string
          note?: string | null
          organisation_id?: string
          titre?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "devoirs_classe_id_fkey"
            columns: ["classe_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devoirs_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devoirs_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_anciens_eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devoirs_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_eleves_a_reinscrire"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devoirs_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      devoirs_vus: {
        Row: {
          devoir_id: string
          eleve_id: string
          id: string
          parent_user_id: string
          vu_at: string
        }
        Insert: {
          devoir_id: string
          eleve_id: string
          id?: string
          parent_user_id: string
          vu_at?: string
        }
        Update: {
          devoir_id?: string
          eleve_id?: string
          id?: string
          parent_user_id?: string
          vu_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "devoirs_vus_devoir_id_fkey"
            columns: ["devoir_id"]
            isOneToOne: false
            referencedRelation: "devoirs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devoirs_vus_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devoirs_vus_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_anciens_eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devoirs_vus_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_eleves_a_reinscrire"
            referencedColumns: ["id"]
          },
        ]
      }
      eleves: {
        Row: {
          actif: boolean | null
          adresse: string
          allergies: string | null
          annee_scolaire: string | null
          archived: boolean | null
          assurance_url: string | null
          autorisation_photo: boolean | null
          autorisation_sortie: boolean | null
          besoin_prise_en_charge: boolean
          classe_id: string | null
          classe_id_precedente: string | null
          code_postal: string | null
          comportement_dernier_reset_mois: string | null
          created_at: string | null
          date_changement_statut: string | null
          date_inscription: string | null
          date_naissance: string
          email_tuteur: string | null
          en_attente_reinscription: boolean
          formule_inscription: string
          handicap: string | null
          id: string
          lieu_naissance: string | null
          nom: string
          nom_tuteur: string
          nombre_freres_soeurs: number | null
          note_changement_statut: string | null
          organisation_id: string | null
          photo_url: string | null
          prenom: string
          prenom_tuteur: string
          reinscrit_annee_suivante: boolean | null
          sens_palier1: string | null
          sexe: string | null
          situation_parents: string | null
          statut_eleve: Database["public"]["Enums"]["statut_eleve"] | null
          telephone_maman: string | null
          telephone_tuteur: string
          telephone_tuteur_2: string | null
          updated_at: string | null
          ville: string | null
          whatsapp_maman: boolean
          whatsapp_pere: boolean
        }
        Insert: {
          actif?: boolean | null
          adresse: string
          allergies?: string | null
          annee_scolaire?: string | null
          archived?: boolean | null
          assurance_url?: string | null
          autorisation_photo?: boolean | null
          autorisation_sortie?: boolean | null
          besoin_prise_en_charge?: boolean
          classe_id?: string | null
          classe_id_precedente?: string | null
          code_postal?: string | null
          comportement_dernier_reset_mois?: string | null
          created_at?: string | null
          date_changement_statut?: string | null
          date_inscription?: string | null
          date_naissance: string
          email_tuteur?: string | null
          en_attente_reinscription?: boolean
          formule_inscription: string
          handicap?: string | null
          id?: string
          lieu_naissance?: string | null
          nom: string
          nom_tuteur: string
          nombre_freres_soeurs?: number | null
          note_changement_statut?: string | null
          organisation_id?: string | null
          photo_url?: string | null
          prenom: string
          prenom_tuteur: string
          reinscrit_annee_suivante?: boolean | null
          sens_palier1?: string | null
          sexe?: string | null
          situation_parents?: string | null
          statut_eleve?: Database["public"]["Enums"]["statut_eleve"] | null
          telephone_maman?: string | null
          telephone_tuteur: string
          telephone_tuteur_2?: string | null
          updated_at?: string | null
          ville?: string | null
          whatsapp_maman?: boolean
          whatsapp_pere?: boolean
        }
        Update: {
          actif?: boolean | null
          adresse?: string
          allergies?: string | null
          annee_scolaire?: string | null
          archived?: boolean | null
          assurance_url?: string | null
          autorisation_photo?: boolean | null
          autorisation_sortie?: boolean | null
          besoin_prise_en_charge?: boolean
          classe_id?: string | null
          classe_id_precedente?: string | null
          code_postal?: string | null
          comportement_dernier_reset_mois?: string | null
          created_at?: string | null
          date_changement_statut?: string | null
          date_inscription?: string | null
          date_naissance?: string
          email_tuteur?: string | null
          en_attente_reinscription?: boolean
          formule_inscription?: string
          handicap?: string | null
          id?: string
          lieu_naissance?: string | null
          nom?: string
          nom_tuteur?: string
          nombre_freres_soeurs?: number | null
          note_changement_statut?: string | null
          organisation_id?: string | null
          photo_url?: string | null
          prenom?: string
          prenom_tuteur?: string
          reinscrit_annee_suivante?: boolean | null
          sens_palier1?: string | null
          sexe?: string | null
          situation_parents?: string | null
          statut_eleve?: Database["public"]["Enums"]["statut_eleve"] | null
          telephone_maman?: string | null
          telephone_tuteur?: string
          telephone_tuteur_2?: string | null
          updated_at?: string | null
          ville?: string | null
          whatsapp_maman?: boolean
          whatsapp_pere?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "eleves_classe_id_fkey"
            columns: ["classe_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eleves_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      evaluations_arabe: {
        Row: {
          appreciation: string
          classe_id: string
          commentaire: string
          created_at: string | null
          date_evaluation: string
          eleve_id: string
          id: string
          organisation_id: string
          professeur_id: string
          updated_at: string | null
        }
        Insert: {
          appreciation: string
          classe_id: string
          commentaire: string
          created_at?: string | null
          date_evaluation?: string
          eleve_id: string
          id?: string
          organisation_id: string
          professeur_id: string
          updated_at?: string | null
        }
        Update: {
          appreciation?: string
          classe_id?: string
          commentaire?: string
          created_at?: string | null
          date_evaluation?: string
          eleve_id?: string
          id?: string
          organisation_id?: string
          professeur_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "evaluations_arabe_classe_id_fkey"
            columns: ["classe_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evaluations_arabe_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evaluations_arabe_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_anciens_eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evaluations_arabe_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_eleves_a_reinscrire"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evaluations_arabe_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evaluations_arabe_professeur_id_fkey"
            columns: ["professeur_id"]
            isOneToOne: false
            referencedRelation: "professeurs"
            referencedColumns: ["id"]
          },
        ]
      }
      historique_actions_admin: {
        Row: {
          action_cible: string | null
          action_type: string
          admin_user_id: string
          created_at: string | null
          details: Json | null
          id: string
        }
        Insert: {
          action_cible?: string | null
          action_type: string
          admin_user_id: string
          created_at?: string | null
          details?: Json | null
          id?: string
        }
        Update: {
          action_cible?: string | null
          action_type?: string
          admin_user_id?: string
          created_at?: string | null
          details?: Json | null
          id?: string
        }
        Relationships: []
      }
      inscriptions: {
        Row: {
          accepte_prise_en_charge: boolean | null
          adresse: string
          adulte_arabe: string | null
          allergies: string | null
          assurance_url: string | null
          autorisation_photo: boolean | null
          autorisation_sortie: boolean | null
          classe_id: string | null
          code_postal: string | null
          created_at: string | null
          date_naissance: string
          date_rdv: string | null
          eleve_id: string | null
          email_tuteur: string | null
          formule_inscription: string
          handicap: string | null
          id: string
          lieu_naissance: string | null
          nom: string
          nom_tuteur: string
          nombre_freres_soeurs: number | null
          notes_admin: string | null
          organisation_id: string | null
          photo_url: string | null
          prenom: string
          prenom_tuteur: string
          raison_refus: string | null
          sexe: string | null
          situation_parents: string | null
          statut: string | null
          telephone_maman: string
          telephone_tuteur: string
          telephone_tuteur_2: string | null
          type_inscrit: string | null
          updated_at: string | null
          ville: string | null
          whatsapp_maman: boolean
          whatsapp_pere: boolean
        }
        Insert: {
          accepte_prise_en_charge?: boolean | null
          adresse: string
          adulte_arabe?: string | null
          allergies?: string | null
          assurance_url?: string | null
          autorisation_photo?: boolean | null
          autorisation_sortie?: boolean | null
          classe_id?: string | null
          code_postal?: string | null
          created_at?: string | null
          date_naissance: string
          date_rdv?: string | null
          eleve_id?: string | null
          email_tuteur?: string | null
          formule_inscription: string
          handicap?: string | null
          id?: string
          lieu_naissance?: string | null
          nom: string
          nom_tuteur: string
          nombre_freres_soeurs?: number | null
          notes_admin?: string | null
          organisation_id?: string | null
          photo_url?: string | null
          prenom: string
          prenom_tuteur: string
          raison_refus?: string | null
          sexe?: string | null
          situation_parents?: string | null
          statut?: string | null
          telephone_maman: string
          telephone_tuteur: string
          telephone_tuteur_2?: string | null
          type_inscrit?: string | null
          updated_at?: string | null
          ville?: string | null
          whatsapp_maman?: boolean
          whatsapp_pere?: boolean
        }
        Update: {
          accepte_prise_en_charge?: boolean | null
          adresse?: string
          adulte_arabe?: string | null
          allergies?: string | null
          assurance_url?: string | null
          autorisation_photo?: boolean | null
          autorisation_sortie?: boolean | null
          classe_id?: string | null
          code_postal?: string | null
          created_at?: string | null
          date_naissance?: string
          date_rdv?: string | null
          eleve_id?: string | null
          email_tuteur?: string | null
          formule_inscription?: string
          handicap?: string | null
          id?: string
          lieu_naissance?: string | null
          nom?: string
          nom_tuteur?: string
          nombre_freres_soeurs?: number | null
          notes_admin?: string | null
          organisation_id?: string | null
          photo_url?: string | null
          prenom?: string
          prenom_tuteur?: string
          raison_refus?: string | null
          sexe?: string | null
          situation_parents?: string | null
          statut?: string | null
          telephone_maman?: string
          telephone_tuteur?: string
          telephone_tuteur_2?: string | null
          type_inscrit?: string | null
          updated_at?: string | null
          ville?: string | null
          whatsapp_maman?: boolean
          whatsapp_pere?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "inscriptions_classe_id_fkey"
            columns: ["classe_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inscriptions_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inscriptions_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_anciens_eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inscriptions_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_eleves_a_reinscrire"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inscriptions_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      justifications: {
        Row: {
          cloturee: boolean
          created_at: string | null
          date_cloture: string | null
          date_demande: string | null
          date_traitement: string | null
          eleve_id: string
          historique: Json
          id: string
          motif: string
          note_valideur: string | null
          organisation_id: string | null
          parent_account_id: string
          pieces_jointes: Json | null
          presence_id: string
          raison_refus: string | null
          statut: string | null
          updated_at: string | null
          valideur_id: string | null
        }
        Insert: {
          cloturee?: boolean
          created_at?: string | null
          date_cloture?: string | null
          date_demande?: string | null
          date_traitement?: string | null
          eleve_id: string
          historique?: Json
          id?: string
          motif: string
          note_valideur?: string | null
          organisation_id?: string | null
          parent_account_id: string
          pieces_jointes?: Json | null
          presence_id: string
          raison_refus?: string | null
          statut?: string | null
          updated_at?: string | null
          valideur_id?: string | null
        }
        Update: {
          cloturee?: boolean
          created_at?: string | null
          date_cloture?: string | null
          date_demande?: string | null
          date_traitement?: string | null
          eleve_id?: string
          historique?: Json
          id?: string
          motif?: string
          note_valideur?: string | null
          organisation_id?: string | null
          parent_account_id?: string
          pieces_jointes?: Json | null
          presence_id?: string
          raison_refus?: string | null
          statut?: string | null
          updated_at?: string | null
          valideur_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "justifications_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "justifications_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_anciens_eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "justifications_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_eleves_a_reinscrire"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "justifications_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "justifications_parent_account_id_fkey"
            columns: ["parent_account_id"]
            isOneToOne: false
            referencedRelation: "professeur_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "justifications_presence_id_fkey"
            columns: ["presence_id"]
            isOneToOne: false
            referencedRelation: "presences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "justifications_valideur_id_fkey"
            columns: ["valideur_id"]
            isOneToOne: false
            referencedRelation: "professeur_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      motifs_comportement: {
        Row: {
          actif: boolean | null
          categorie: string | null
          created_at: string | null
          description: string | null
          id: string
          motif: string
          organisation_id: string | null
          points_deduits: number
          updated_at: string | null
        }
        Insert: {
          actif?: boolean | null
          categorie?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          motif: string
          organisation_id?: string | null
          points_deduits: number
          updated_at?: string | null
        }
        Update: {
          actif?: boolean | null
          categorie?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          motif?: string
          organisation_id?: string | null
          points_deduits?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bareme_comportement_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      notes_admin_eleves: {
        Row: {
          admin_account_id: string
          contenu: string
          created_at: string | null
          eleve_id: string
          id: string
          organisation_id: string | null
          updated_at: string | null
        }
        Insert: {
          admin_account_id: string
          contenu: string
          created_at?: string | null
          eleve_id: string
          id?: string
          organisation_id?: string | null
          updated_at?: string | null
        }
        Update: {
          admin_account_id?: string
          contenu?: string
          created_at?: string | null
          eleve_id?: string
          id?: string
          organisation_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notes_admin_eleves_admin_account_id_fkey"
            columns: ["admin_account_id"]
            isOneToOne: false
            referencedRelation: "professeur_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notes_admin_eleves_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notes_admin_eleves_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_anciens_eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notes_admin_eleves_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_eleves_a_reinscrire"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notes_admin_eleves_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      notes_controle: {
        Row: {
          controle_id: string
          eleve_id: string
          matiere: string
          modifie_par: string | null
          nb_recites: number | null
          note: number
          updated_at: string
        }
        Insert: {
          controle_id: string
          eleve_id: string
          matiere: string
          modifie_par?: string | null
          nb_recites?: number | null
          note: number
          updated_at?: string
        }
        Update: {
          controle_id?: string
          eleve_id?: string
          matiere?: string
          modifie_par?: string | null
          nb_recites?: number | null
          note?: number
          updated_at?: string
        }
        Relationships: []
      }
      notification_subscriptions: {
        Row: {
          actif: boolean | null
          auth: string
          created_at: string | null
          device_info: Json | null
          endpoint: string
          id: string
          p256dh: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          actif?: boolean | null
          auth: string
          created_at?: string | null
          device_info?: Json | null
          endpoint: string
          id?: string
          p256dh: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          actif?: boolean | null
          auth?: string
          created_at?: string | null
          device_info?: Json | null
          endpoint?: string
          id?: string
          p256dh?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      organisations: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          inscriptions_ouvertes: boolean | null
          nom: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          inscriptions_ouvertes?: boolean | null
          nom: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          inscriptions_ouvertes?: boolean | null
          nom?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      parametres_systeme: {
        Row: {
          cle: string
          created_at: string | null
          description: string | null
          id: string
          modifiable_par_admin: boolean | null
          type_donnee: string | null
          updated_at: string | null
          valeur: string
        }
        Insert: {
          cle: string
          created_at?: string | null
          description?: string | null
          id?: string
          modifiable_par_admin?: boolean | null
          type_donnee?: string | null
          updated_at?: string | null
          valeur: string
        }
        Update: {
          cle?: string
          created_at?: string | null
          description?: string | null
          id?: string
          modifiable_par_admin?: boolean | null
          type_donnee?: string | null
          updated_at?: string | null
          valeur?: string
        }
        Relationships: []
      }
      parent_eleves: {
        Row: {
          actif: boolean | null
          contact_principal: boolean | null
          created_at: string | null
          eleve_id: string
          id: string
          organisation_id: string | null
          parent_account_id: string
          relation: string | null
          updated_at: string | null
        }
        Insert: {
          actif?: boolean | null
          contact_principal?: boolean | null
          created_at?: string | null
          eleve_id: string
          id?: string
          organisation_id?: string | null
          parent_account_id: string
          relation?: string | null
          updated_at?: string | null
        }
        Update: {
          actif?: boolean | null
          contact_principal?: boolean | null
          created_at?: string | null
          eleve_id?: string
          id?: string
          organisation_id?: string | null
          parent_account_id?: string
          relation?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "parent_eleves_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_eleves_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_anciens_eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_eleves_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_eleves_a_reinscrire"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_eleves_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_eleves_parent_account_id_fkey"
            columns: ["parent_account_id"]
            isOneToOne: false
            referencedRelation: "professeur_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      points_comportement: {
        Row: {
          created_at: string | null
          date: string | null
          eleve_id: string
          id: string
          motif: string
          points: number
          professeur_id: string | null
          type: string | null
        }
        Insert: {
          created_at?: string | null
          date?: string | null
          eleve_id: string
          id?: string
          motif: string
          points: number
          professeur_id?: string | null
          type?: string | null
        }
        Update: {
          created_at?: string | null
          date?: string | null
          eleve_id?: string
          id?: string
          motif?: string
          points?: number
          professeur_id?: string | null
          type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "points_comportement_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "points_comportement_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_anciens_eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "points_comportement_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_eleves_a_reinscrire"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "points_comportement_professeur_id_fkey"
            columns: ["professeur_id"]
            isOneToOne: false
            referencedRelation: "professeurs"
            referencedColumns: ["id"]
          },
        ]
      }
      poemes: {
        Row: {
          created_at: string
          cree_par: string | null
          fichier_path: string
          id: string
          nb_vers: number
          organisation_id: string
          professeur_id: string | null
          titre: string
          toutes_classes: boolean
          updated_at: string
        }
        Insert: {
          created_at?: string
          cree_par?: string | null
          fichier_path: string
          id?: string
          nb_vers: number
          organisation_id: string
          professeur_id?: string | null
          titre: string
          toutes_classes?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          cree_par?: string | null
          fichier_path?: string
          id?: string
          nb_vers?: number
          organisation_id?: string
          professeur_id?: string | null
          titre?: string
          toutes_classes?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      poemes_classes: {
        Row: {
          classe_id: string
          poeme_id: string
        }
        Insert: {
          classe_id: string
          poeme_id: string
        }
        Update: {
          classe_id?: string
          poeme_id?: string
        }
        Relationships: []
      }
      presences: {
        Row: {
          annee_scolaire: string | null
          classe_id: string
          created_at: string | null
          date: string
          date_justification: string | null
          duree_retard: number | null
          eleve_id: string
          id: string
          justifie: boolean | null
          motif_justification: string | null
          notes: string | null
          organisation_id: string | null
          professeur_id: string | null
          statut: string
          updated_at: string | null
        }
        Insert: {
          annee_scolaire?: string | null
          classe_id: string
          created_at?: string | null
          date?: string
          date_justification?: string | null
          duree_retard?: number | null
          eleve_id: string
          id?: string
          justifie?: boolean | null
          motif_justification?: string | null
          notes?: string | null
          organisation_id?: string | null
          professeur_id?: string | null
          statut: string
          updated_at?: string | null
        }
        Update: {
          annee_scolaire?: string | null
          classe_id?: string
          created_at?: string | null
          date?: string
          date_justification?: string | null
          duree_retard?: number | null
          eleve_id?: string
          id?: string
          justifie?: boolean | null
          motif_justification?: string | null
          notes?: string | null
          organisation_id?: string | null
          professeur_id?: string | null
          statut?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "presences_classe_id_fkey"
            columns: ["classe_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presences_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presences_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_anciens_eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presences_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_eleves_a_reinscrire"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presences_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presences_professeur_id_fkey"
            columns: ["professeur_id"]
            isOneToOne: false
            referencedRelation: "professeurs"
            referencedColumns: ["id"]
          },
        ]
      }
      prises_en_charge: {
        Row: {
          actif: boolean | null
          created_at: string | null
          date_demande: string
          date_fin: string | null
          date_reponse: string | null
          eleve_id: string
          id: string
          note_admin: string | null
          note_parent: string | null
          organisation_id: string | null
          parent_eleve_id: string | null
          parent_responsable_id: string | null
          statut: string
          updated_at: string | null
        }
        Insert: {
          actif?: boolean | null
          created_at?: string | null
          date_demande?: string
          date_fin?: string | null
          date_reponse?: string | null
          eleve_id: string
          id?: string
          note_admin?: string | null
          note_parent?: string | null
          organisation_id?: string | null
          parent_eleve_id?: string | null
          parent_responsable_id?: string | null
          statut?: string
          updated_at?: string | null
        }
        Update: {
          actif?: boolean | null
          created_at?: string | null
          date_demande?: string
          date_fin?: string | null
          date_reponse?: string | null
          eleve_id?: string
          id?: string
          note_admin?: string | null
          note_parent?: string | null
          organisation_id?: string | null
          parent_eleve_id?: string | null
          parent_responsable_id?: string | null
          statut?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "prises_en_charge_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prises_en_charge_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_anciens_eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prises_en_charge_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_eleves_a_reinscrire"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prises_en_charge_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prises_en_charge_parent_eleve_id_fkey"
            columns: ["parent_eleve_id"]
            isOneToOne: false
            referencedRelation: "eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prises_en_charge_parent_eleve_id_fkey"
            columns: ["parent_eleve_id"]
            isOneToOne: false
            referencedRelation: "v_anciens_eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prises_en_charge_parent_eleve_id_fkey"
            columns: ["parent_eleve_id"]
            isOneToOne: false
            referencedRelation: "v_eleves_a_reinscrire"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prises_en_charge_parent_responsable_id_fkey"
            columns: ["parent_responsable_id"]
            isOneToOne: false
            referencedRelation: "professeur_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      professeur_accounts: {
        Row: {
          accepte_prise_en_charge: boolean | null
          actif: boolean | null
          active_role: string | null
          created_at: string | null
          id: string
          nom: string | null
          organisation_id: string | null
          prenom: string | null
          professeur_id: string | null
          role: string
          roles: string[] | null
          telephone: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          accepte_prise_en_charge?: boolean | null
          actif?: boolean | null
          active_role?: string | null
          created_at?: string | null
          id?: string
          nom?: string | null
          organisation_id?: string | null
          prenom?: string | null
          professeur_id?: string | null
          role?: string
          roles?: string[] | null
          telephone?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          accepte_prise_en_charge?: boolean | null
          actif?: boolean | null
          active_role?: string | null
          created_at?: string | null
          id?: string
          nom?: string | null
          organisation_id?: string | null
          prenom?: string | null
          professeur_id?: string | null
          role?: string
          roles?: string[] | null
          telephone?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "professeur_accounts_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "professeur_accounts_professeur_id_fkey"
            columns: ["professeur_id"]
            isOneToOne: true
            referencedRelation: "professeurs"
            referencedColumns: ["id"]
          },
        ]
      }
      professeurs: {
        Row: {
          actif: boolean | null
          created_at: string | null
          email: string
          id: string
          nom: string
          organisation_id: string | null
          prenom: string
          telephone: string | null
          updated_at: string | null
        }
        Insert: {
          actif?: boolean | null
          created_at?: string | null
          email: string
          id?: string
          nom: string
          organisation_id?: string | null
          prenom: string
          telephone?: string | null
          updated_at?: string | null
        }
        Update: {
          actif?: boolean | null
          created_at?: string | null
          email?: string
          id?: string
          nom?: string
          organisation_id?: string | null
          prenom?: string
          telephone?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "professeurs_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      punitions: {
        Row: {
          annee_scolaire: string | null
          created_at: string | null
          date_execution: string | null
          date_punition: string
          deduction_id: string | null
          description: string
          eleve_id: string
          id: string
          note_execution: string | null
          organisation_id: string | null
          seuil_atteint: number
          statut: string | null
          type_punition: string
          updated_at: string | null
        }
        Insert: {
          annee_scolaire?: string | null
          created_at?: string | null
          date_execution?: string | null
          date_punition?: string
          deduction_id?: string | null
          description: string
          eleve_id: string
          id?: string
          note_execution?: string | null
          organisation_id?: string | null
          seuil_atteint: number
          statut?: string | null
          type_punition: string
          updated_at?: string | null
        }
        Update: {
          annee_scolaire?: string | null
          created_at?: string | null
          date_execution?: string | null
          date_punition?: string
          deduction_id?: string | null
          description?: string
          eleve_id?: string
          id?: string
          note_execution?: string | null
          organisation_id?: string | null
          seuil_atteint?: number
          statut?: string | null
          type_punition?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "punitions_deduction_id_fkey"
            columns: ["deduction_id"]
            isOneToOne: false
            referencedRelation: "deductions_points"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "punitions_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "punitions_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_anciens_eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "punitions_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_eleves_a_reinscrire"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "punitions_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      recitations_devoirs: {
        Row: {
          classe_id: string
          consignes: string | null
          created_at: string
          date_prevue: string
          eleve_id: string
          id: string
          organisation_id: string | null
          professeur_id: string
          sourate_debut_nom: string
          sourate_debut_numero: number
          sourate_fin_nom: string
          sourate_fin_numero: number
          type_seance: string
          statut: string
          updated_at: string
          verset_debut: number
          verset_fin: number
        }
        Insert: {
          classe_id: string
          consignes?: string | null
          created_at?: string
          date_prevue: string
          eleve_id: string
          id?: string
          organisation_id?: string | null
          professeur_id: string
          sourate_debut_nom: string
          sourate_debut_numero: number
          sourate_fin_nom: string
          sourate_fin_numero: number
          type_seance?: string
          statut?: string
          updated_at?: string
          verset_debut: number
          verset_fin: number
        }
        Update: {
          classe_id?: string
          consignes?: string | null
          created_at?: string
          date_prevue?: string
          eleve_id?: string
          id?: string
          organisation_id?: string | null
          professeur_id?: string
          sourate_debut_nom?: string
          sourate_debut_numero?: number
          sourate_fin_nom?: string
          sourate_fin_numero?: number
          type_seance?: string
          statut?: string
          updated_at?: string
          verset_debut?: number
          verset_fin?: number
        }
        Relationships: [
          {
            foreignKeyName: "recitations_devoirs_classe_id_fkey"
            columns: ["classe_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recitations_devoirs_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recitations_devoirs_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recitations_devoirs_professeur_id_fkey"
            columns: ["professeur_id"]
            isOneToOne: false
            referencedRelation: "professeurs"
            referencedColumns: ["id"]
          },
        ]
      }
      recitations_coran: {
        Row: {
          annee_scolaire: string | null
          classe_id: string
          created_at: string | null
          date_recitation: string
          devoir_id: string | null
          eleve_id: string
          id: string
          note: string
          organisation_id: string | null
          professeur_id: string
          remarque: string | null
          sourate_debut_nom: string
          sourate_debut_numero: number
          sourate_fin_nom: string
          sourate_fin_numero: number
          type_seance: string
          updated_at: string | null
          verset_debut: number
          verset_fin: number
        }
        Insert: {
          annee_scolaire?: string | null
          classe_id: string
          created_at?: string | null
          date_recitation?: string
          devoir_id?: string | null
          eleve_id: string
          id?: string
          note: string
          organisation_id?: string | null
          professeur_id: string
          remarque?: string | null
          sourate_debut_nom: string
          sourate_debut_numero: number
          sourate_fin_nom: string
          sourate_fin_numero: number
          type_seance?: string
          updated_at?: string | null
          verset_debut: number
          verset_fin: number
        }
        Update: {
          annee_scolaire?: string | null
          classe_id?: string
          created_at?: string | null
          date_recitation?: string
          devoir_id?: string | null
          eleve_id?: string
          id?: string
          note?: string
          organisation_id?: string | null
          professeur_id?: string
          remarque?: string | null
          sourate_debut_nom?: string
          sourate_debut_numero?: number
          sourate_fin_nom?: string
          sourate_fin_numero?: number
          type_seance?: string
          updated_at?: string | null
          verset_debut?: number
          verset_fin?: number
        }
        Relationships: [
          {
            foreignKeyName: "recitations_coran_devoir_id_fkey"
            columns: ["devoir_id"]
            isOneToOne: false
            referencedRelation: "recitations_devoirs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recitations_coran_classe_id_fkey"
            columns: ["classe_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recitations_coran_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recitations_coran_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_anciens_eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recitations_coran_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "v_eleves_a_reinscrire"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recitations_coran_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recitations_coran_professeur_id_fkey"
            columns: ["professeur_id"]
            isOneToOne: false
            referencedRelation: "professeurs"
            referencedColumns: ["id"]
          },
        ]
      }
      recitations_poemes: {
        Row: {
          classe_id: string | null
          created_at: string
          date_recitation: string
          eleve_id: string
          id: string
          organisation_id: string | null
          poeme_id: string
          professeur_id: string | null
          remarque: string | null
          resultat: string
          vers_debut: number
          vers_fin: number
        }
        Insert: {
          classe_id?: string | null
          created_at?: string
          date_recitation?: string
          eleve_id: string
          id?: string
          organisation_id?: string | null
          poeme_id: string
          professeur_id?: string | null
          remarque?: string | null
          resultat: string
          vers_debut: number
          vers_fin: number
        }
        Update: {
          classe_id?: string | null
          created_at?: string
          date_recitation?: string
          eleve_id?: string
          id?: string
          organisation_id?: string | null
          poeme_id?: string
          professeur_id?: string | null
          remarque?: string | null
          resultat?: string
          vers_debut?: number
          vers_fin?: number
        }
        Relationships: []
      }
      sessions_cours: {
        Row: {
          classe_id: string
          created_at: string | null
          date: string
          depart_anticipe_minutes: number | null
          duree_effective_minutes: number | null
          duree_prevue_minutes: number | null
          heure_arrivee: string
          heure_depart: string | null
          heure_prevue_debut: string
          heure_prevue_fin: string
          id: string
          notes: string | null
          organisation_id: string | null
          professeur_id: string
          retard_minutes: number | null
          statut: string | null
          updated_at: string | null
        }
        Insert: {
          classe_id: string
          created_at?: string | null
          date?: string
          depart_anticipe_minutes?: number | null
          duree_effective_minutes?: number | null
          duree_prevue_minutes?: number | null
          heure_arrivee: string
          heure_depart?: string | null
          heure_prevue_debut: string
          heure_prevue_fin: string
          id?: string
          notes?: string | null
          organisation_id?: string | null
          professeur_id: string
          retard_minutes?: number | null
          statut?: string | null
          updated_at?: string | null
        }
        Update: {
          classe_id?: string
          created_at?: string | null
          date?: string
          depart_anticipe_minutes?: number | null
          duree_effective_minutes?: number | null
          duree_prevue_minutes?: number | null
          heure_arrivee?: string
          heure_depart?: string | null
          heure_prevue_debut?: string
          heure_prevue_fin?: string
          id?: string
          notes?: string | null
          organisation_id?: string | null
          professeur_id?: string
          retard_minutes?: number | null
          statut?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sessions_cours_classe_id_fkey"
            columns: ["classe_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_cours_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_cours_professeur_id_fkey"
            columns: ["professeur_id"]
            isOneToOne: false
            referencedRelation: "professeurs"
            referencedColumns: ["id"]
          },
        ]
      }
      solde_points_eleves: {
        Row: {
          created_at: string | null
          derniere_deduction_date: string | null
          derniere_reinitialisation_date: string | null
          eleve_id: string
          organisation_id: string | null
          points_actuels: number
          total_deduit: number
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          derniere_deduction_date?: string | null
          derniere_reinitialisation_date?: string | null
          eleve_id: string
          organisation_id?: string | null
          points_actuels?: number
          total_deduit?: number
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          derniere_deduction_date?: string | null
          derniere_reinitialisation_date?: string | null
          eleve_id?: string
          organisation_id?: string | null
          points_actuels?: number
          total_deduit?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "solde_points_eleves_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: true
            referencedRelation: "eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solde_points_eleves_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: true
            referencedRelation: "v_anciens_eleves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solde_points_eleves_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: true
            referencedRelation: "v_eleves_a_reinscrire"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solde_points_eleves_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          id: string
          email: string
          password_hash: string
          email_verified: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          email: string
          password_hash: string
          email_verified?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string
          password_hash?: string
          email_verified?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      v_anciens_eleves: {
        Row: {
          actif: boolean | null
          adresse: string | null
          allergies: string | null
          autorisation_photo: boolean | null
          autorisation_sortie: boolean | null
          classe_id: string | null
          classe_niveau: string | null
          classe_nom: string | null
          code_postal: string | null
          created_at: string | null
          date_changement_statut: string | null
          date_inscription: string | null
          date_naissance: string | null
          email_tuteur: string | null
          formule_inscription: string | null
          handicap: string | null
          id: string | null
          lieu_naissance: string | null
          nom: string | null
          nom_tuteur: string | null
          nombre_freres_soeurs: number | null
          note_changement_statut: string | null
          prenom: string | null
          prenom_tuteur: string | null
          reinscrit_annee_suivante: boolean | null
          sexe: string | null
          situation_parents: string | null
          statut_eleve: Database["public"]["Enums"]["statut_eleve"] | null
          telephone_tuteur: string | null
          telephone_tuteur_2: string | null
          updated_at: string | null
          ville: string | null
        }
        Relationships: [
          {
            foreignKeyName: "eleves_classe_id_fkey"
            columns: ["classe_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      v_eleves_a_reinscrire: {
        Row: {
          classe_nom: string | null
          formule_inscription: string | null
          id: string | null
          nom: string | null
          prenom: string | null
          reinscrit_annee_suivante: boolean | null
        }
        Relationships: []
      }
    }
    Functions: {
      archiver_eleves_non_reinscrits: {
        Args: never
        Returns: {
          eleves_archives: Json
          nb_archivages: number
        }[]
      }
      calculer_solde_eleve: {
        Args: { p_date_debut_annee?: string; p_eleve_id: string }
        Returns: number
      }
      generer_punition_si_seuil_atteint: {
        Args: {
          p_deduction_id: string
          p_eleve_id: string
          p_solde_actuel: number
        }
        Returns: undefined
      }
      get_active_role: { Args: never; Returns: string }
      get_derniere_progression_eleve: {
        Args: { p_eleve_id: string }
        Returns: {
          dernier_verset_fin: number
          sourate_debut_nom: string
          sourate_debut_numero: number
          sourate_fin_nom: string
          sourate_fin_numero: number
        }[]
      }
      get_organisation_id_from_type_cours: {
        Args: { type_cours: string }
        Returns: string
      }
      get_parametre_systeme: { Args: { p_cle: string }; Returns: string }
      get_stats_sessions_professeur: {
        Args: {
          p_date_debut?: string
          p_date_fin?: string
          p_professeur_id: string
        }
        Returns: {
          duree_moyenne_effective: number
          duree_moyenne_prevue: number
          moyenne_depart_anticipe_minutes: number
          moyenne_retard_minutes: number
          sessions_terminees: number
          taux_ponctualite_arrivee: number
          taux_ponctualite_depart: number
          taux_respect_duree: number
          total_depart_anticipe_minutes: number
          total_retard_minutes: number
          total_sessions: number
        }[]
      }
      get_user_role: { Args: never; Returns: string }
      get_user_roles: { Args: never; Returns: string[] }
      is_periode_inscription_active: { Args: never; Returns: boolean }
      nettoyer_ancienne_photo_eleve: {
        Args: { p_eleve_id: string; p_nouvelle_photo_url: string }
        Returns: undefined
      }
      professeur_a_acces_classe: {
        Args: { p_classe_id: string }
        Returns: boolean
      }
      reactiver_ancien_eleve: {
        Args: { p_eleve_id: string; p_note?: string }
        Returns: boolean
      }
      reinitialiser_comportement_mensuel: { Args: never; Returns: undefined }
      reinitialiser_reinscriptions: { Args: never; Returns: number }
      set_active_role: { Args: { new_active_role: string }; Returns: boolean }
      update_parametre_systeme: {
        Args: { p_admin_user_id?: string; p_cle: string; p_valeur: string }
        Returns: boolean
      }
      user_has_role: { Args: { required_role: string }; Returns: boolean }
    }
    Enums: {
      statut_eleve: "actif" | "ancien_eleve"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      statut_eleve: ["actif", "ancien_eleve"],
    },
  },
} as const
