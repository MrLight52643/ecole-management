import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database.types";

export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        // Activer la persistence de session
        persistSession: true,
        // Auto-refresh du token avant expiration
        autoRefreshToken: true,
        // Détecter automatiquement la session dans l'URL (ex: magic links)
        detectSessionInUrl: true,
        // Flow PKCE pour une meilleure sécurité
        flowType: 'pkce',
        // Utiliser sessionStorage pour isoler chaque onglet (pas de partage entre onglets)
        storage: typeof window !== 'undefined' ? window.sessionStorage : undefined,
      },
    }
  );
}
