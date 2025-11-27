export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      professeur_accounts: {
        Row: {
          actif: boolean | null
          created_at: string | null
          id: string
          professeur_id: string
          role: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          actif?: boolean | null
          created_at?: string | null
          id?: string
          professeur_id: string
          role?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          actif?: boolean | null
          created_at?: string | null
          id?: string
          professeur_id?: string
          role?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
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
          prenom?: string
          telephone?: string | null
          updated_at?: string | null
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
          id: string
          jours_semaine: string[] | null
          niveau: string | null
          nom: string
          updated_at: string | null
        }
        Insert: {
          actif?: boolean | null
          capacite_max?: number | null
          created_at?: string | null
          description?: string | null
          horaire_debut?: string | null
          horaire_fin?: string | null
          id?: string
          jours_semaine?: string[] | null
          niveau?: string | null
          nom: string
          updated_at?: string | null
        }
        Update: {
          actif?: boolean | null
          capacite_max?: number | null
          created_at?: string | null
          description?: string | null
          horaire_debut?: string | null
          horaire_fin?: string | null
          id?: string
          jours_semaine?: string[] | null
          niveau?: string | null
          nom?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      eleves: {
        Row: {
          actif: boolean | null
          adresse: string
          allergies: string | null
          autorisation_photo: boolean | null
          autorisation_sortie: boolean | null
          classe_id: string | null
          code_postal: string | null
          created_at: string | null
          date_inscription: string | null
          date_naissance: string
          email_tuteur: string | null
          formule_inscription: string
          handicap: string | null
          id: string
          lieu_naissance: string | null
          nom: string
          nom_tuteur: string
          nombre_freres_soeurs: number | null
          prenom: string
          prenom_tuteur: string
          sexe: string | null
          situation_parents: string | null
          telephone_tuteur: string
          telephone_tuteur_2: string | null
          updated_at: string | null
          ville: string | null
        }
        Insert: {
          actif?: boolean | null
          adresse: string
          allergies?: string | null
          autorisation_photo?: boolean | null
          autorisation_sortie?: boolean | null
          classe_id?: string | null
          code_postal?: string | null
          created_at?: string | null
          date_inscription?: string | null
          date_naissance: string
          email_tuteur?: string | null
          formule_inscription: string
          handicap?: string | null
          id?: string
          lieu_naissance?: string | null
          nom: string
          nom_tuteur: string
          nombre_freres_soeurs?: number | null
          prenom: string
          prenom_tuteur: string
          sexe?: string | null
          situation_parents?: string | null
          telephone_tuteur: string
          telephone_tuteur_2?: string | null
          updated_at?: string | null
          ville?: string | null
        }
        Update: {
          actif?: boolean | null
          adresse?: string
          allergies?: string | null
          autorisation_photo?: boolean | null
          autorisation_sortie?: boolean | null
          classe_id?: string | null
          code_postal?: string | null
          created_at?: string | null
          date_inscription?: string | null
          date_naissance?: string
          email_tuteur?: string | null
          formule_inscription?: string
          handicap?: string | null
          id?: string
          lieu_naissance?: string | null
          nom?: string
          nom_tuteur?: string
          nombre_freres_soeurs?: number | null
          prenom?: string
          prenom_tuteur?: string
          sexe?: string | null
          situation_parents?: string | null
          telephone_tuteur?: string
          telephone_tuteur_2?: string | null
          updated_at?: string | null
          ville?: string | null
        }
        Relationships: []
      }
      presences: {
        Row: {
          classe_id: string
          created_at: string | null
          date: string
          date_justification: string | null
          eleve_id: string
          id: string
          justifie: boolean | null
          motif_justification: string | null
          notes: string | null
          professeur_id: string | null
          statut: string
          updated_at: string | null
        }
        Insert: {
          classe_id: string
          created_at?: string | null
          date?: string
          date_justification?: string | null
          eleve_id: string
          id?: string
          justifie?: boolean | null
          motif_justification?: string | null
          notes?: string | null
          professeur_id?: string | null
          statut: string
          updated_at?: string | null
        }
        Update: {
          classe_id?: string
          created_at?: string | null
          date?: string
          date_justification?: string | null
          eleve_id?: string
          id?: string
          justifie?: boolean | null
          motif_justification?: string | null
          notes?: string | null
          professeur_id?: string | null
          statut?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      affectations_profs_classes: {
        Row: {
          actif: boolean | null
          classe_id: string
          created_at: string | null
          date_debut: string
          date_fin: string | null
          id: string
          professeur_id: string
        }
        Insert: {
          actif?: boolean | null
          classe_id: string
          created_at?: string | null
          date_debut?: string
          date_fin?: string | null
          id?: string
          professeur_id: string
        }
        Update: {
          actif?: boolean | null
          classe_id?: string
          created_at?: string | null
          date_debut?: string
          date_fin?: string | null
          id?: string
          professeur_id?: string
        }
        Relationships: []
      }
      inscriptions: {
        Row: {
          adresse: string
          allergies: string | null
          autorisation_photo: boolean | null
          autorisation_sortie: boolean | null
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
          prenom: string
          prenom_tuteur: string
          raison_refus: string | null
          sexe: string | null
          situation_parents: string | null
          statut: string | null
          telephone_tuteur: string
          telephone_tuteur_2: string | null
          updated_at: string | null
          ville: string | null
        }
        Insert: {
          adresse: string
          allergies?: string | null
          autorisation_photo?: boolean | null
          autorisation_sortie?: boolean | null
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
          prenom: string
          prenom_tuteur: string
          raison_refus?: string | null
          sexe?: string | null
          situation_parents?: string | null
          statut?: string | null
          telephone_tuteur: string
          telephone_tuteur_2?: string | null
          updated_at?: string | null
          ville?: string | null
        }
        Update: {
          adresse?: string
          allergies?: string | null
          autorisation_photo?: boolean | null
          autorisation_sortie?: boolean | null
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
          prenom?: string
          prenom_tuteur?: string
          raison_refus?: string | null
          sexe?: string | null
          situation_parents?: string | null
          statut?: string | null
          telephone_tuteur?: string
          telephone_tuteur_2?: string | null
          updated_at?: string | null
          ville?: string | null
        }
        Relationships: []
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
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">
type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<T extends keyof DefaultSchema["Tables"]> = DefaultSchema["Tables"][T]["Row"]
export type TablesInsert<T extends keyof DefaultSchema["Tables"]> = DefaultSchema["Tables"][T]["Insert"]
export type TablesUpdate<T extends keyof DefaultSchema["Tables"]> = DefaultSchema["Tables"][T]["Update"]
