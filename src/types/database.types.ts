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
        Relationships: [
          {
            foreignKeyName: "affectations_profs_classes_classe_id_fkey"
            columns: ["classe_id"]
            isOneToOne: false
            referencedRelation: "classes"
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
        Relationships: [
          {
            foreignKeyName: "inscriptions_eleve_id_fkey"
            columns: ["eleve_id"]
            isOneToOne: false
            referencedRelation: "eleves"
            referencedColumns: ["id"]
          },
        ]
      }
      justifications: {
        Row: {
          created_at: string | null
          date_demande: string | null
          date_traitement: string | null
          eleve_id: string
          id: string
          motif: string
          note_valideur: string | null
          parent_account_id: string
          pieces_jointes: Json | null
          presence_id: string
          raison_refus: string | null
          statut: string | null
          updated_at: string | null
          valideur_id: string | null
        }
        Insert: {
          created_at?: string | null
          date_demande?: string | null
          date_traitement?: string | null
          eleve_id: string
          id?: string
          motif: string
          note_valideur?: string | null
          parent_account_id: string
          pieces_jointes?: Json | null
          presence_id: string
          raison_refus?: string | null
          statut?: string | null
          updated_at?: string | null
          valideur_id?: string | null
        }
        Update: {
          created_at?: string | null
          date_demande?: string | null
          date_traitement?: string | null
          eleve_id?: string
          id?: string
          motif?: string
          note_valideur?: string | null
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
      parent_eleves: {
        Row: {
          actif: boolean | null
          contact_principal: boolean | null
          created_at: string | null
          eleve_id: string
          id: string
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
            foreignKeyName: "points_comportement_professeur_id_fkey"
            columns: ["professeur_id"]
            isOneToOne: false
            referencedRelation: "professeurs"
            referencedColumns: ["id"]
          },
        ]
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
            foreignKeyName: "presences_professeur_id_fkey"
            columns: ["professeur_id"]
            isOneToOne: false
            referencedRelation: "professeurs"
            referencedColumns: ["id"]
          },
        ]
      }
      professeur_accounts: {
        Row: {
          actif: boolean | null
          created_at: string | null
          id: string
          professeur_id: string | null
          role: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          actif?: boolean | null
          created_at?: string | null
          id?: string
          professeur_id?: string | null
          role?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          actif?: boolean | null
          created_at?: string | null
          id?: string
          professeur_id?: string | null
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_user_role: { Args: never; Returns: string }
      professeur_a_acces_classe: {
        Args: { p_classe_id: string }
        Returns: boolean
      }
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
    Enums: {},
  },
} as const
