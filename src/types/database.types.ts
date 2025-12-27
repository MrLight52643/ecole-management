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
          code_postal: string | null
          comportement_dernier_reset_mois: string | null
          created_at: string | null
          date_changement_statut: string | null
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
          note_changement_statut: string | null
          organisation_id: string | null
          photo_url: string | null
          prenom: string
          prenom_tuteur: string
          reinscrit_annee_suivante: boolean | null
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
          code_postal?: string | null
          comportement_dernier_reset_mois?: string | null
          created_at?: string | null
          date_changement_statut?: string | null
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
          note_changement_statut?: string | null
          organisation_id?: string | null
          photo_url?: string | null
          prenom: string
          prenom_tuteur: string
          reinscrit_annee_suivante?: boolean | null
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
          code_postal?: string | null
          comportement_dernier_reset_mois?: string | null
          created_at?: string | null
          date_changement_statut?: string | null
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
          note_changement_statut?: string | null
          organisation_id?: string | null
          photo_url?: string | null
          prenom?: string
          prenom_tuteur?: string
          reinscrit_annee_suivante?: boolean | null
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
        Relationships: []
      }
    }
    Views: {}
    Functions: {}
    Enums: {
      statut_eleve: "actif" | "ancien_eleve"
    }
    CompositeTypes: {}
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
