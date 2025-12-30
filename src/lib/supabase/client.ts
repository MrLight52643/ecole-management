import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database.types";

export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        // Activer la persistence de session dans le localStorage
        persistSession: true,
        // Auto-refresh du token avant expiration
        autoRefreshToken: true,
        // Détecter automatiquement la session dans l'URL (ex: magic links)
        detectSessionInUrl: true,
        // Flow PKCE pour une meilleure sécurité et gestion multi-onglets
        flowType: 'pkce',
        // Utiliser le localStorage pour partager entre onglets
        storage: typeof window !== 'undefined' ? window.localStorage : undefined,
        // Gérer les changements de session entre onglets
        storageKey: 'sb-auth-token',
      },
    }
  );
}
