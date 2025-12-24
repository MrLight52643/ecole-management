export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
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
      }
      inscriptions: {
        Row: {
          id: string
          [key: string]: any
        }
        Insert: {
          id?: string
          [key: string]: any
        }
        Update: {
          id?: string
          [key: string]: any
        }
      }
      [key: string]: {
        Row: { [key: string]: any }
        Insert: { [key: string]: any }
        Update: { [key: string]: any }
      }
    }
  }
}

// Helper types pour accès facile aux types de tables
export type Tables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row']
export type TablesInsert<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Insert']
export type TablesUpdate<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Update']
