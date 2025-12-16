'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { isRateLimited, RATE_LIMITS } from '@/lib/security/rate-limit';

export type AuthActionResult = {
  success: boolean;
  error?: string;
  message?: string;
};

/**
 * Obtenir l'IP du client depuis les headers
 */
async function getClientIpFromHeaders(): Promise<string> {
  const headersList = await headers();

  // Vercel et autres hébergeurs
  const forwarded = headersList.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }

  // Cloudflare
  const cfIp = headersList.get('cf-connecting-ip');
  if (cfIp) {
    return cfIp;
  }

  // x-real-ip
  const realIp = headersList.get('x-real-ip');
  if (realIp) {
    return realIp;
  }

  return 'unknown';
}

/**
 * Action: Se connecter avec email/password
 */
export async function login(email: string, password: string): Promise<AuthActionResult> {
  console.log('🔐 [SERVER LOGIN] START - Email:', email);

  try {
    // Rate limiting
    const clientIp = await getClientIpFromHeaders();
    const rateLimitKey = `login:${clientIp}`;

    console.log('🚦 [RATE LIMIT] Checking rate limit for IP:', clientIp);
    const isLimited = await isRateLimited(rateLimitKey, RATE_LIMITS.LOGIN);

    if (isLimited) {
      console.warn('⛔ [RATE LIMIT] Too many login attempts from:', clientIp);
      return {
        success: false,
        error: 'Trop de tentatives de connexion. Veuillez réessayer dans 15 minutes.',
      };
    }

    console.log('✅ [RATE LIMIT] Check passed');

    console.log('🔐 [SERVER LOGIN] Creating Supabase client...');
    const supabase = await createClient();
    console.log('🔐 [SERVER LOGIN] Supabase client created');

    console.log('🔐 [SERVER LOGIN] Calling signInWithPassword...');
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    console.log('🔐 [SERVER LOGIN] SignIn response:', { hasData: !!data, hasError: !!error });

    if (error) {
      console.error('❌ [SERVER LOGIN] Supabase error:', error);
      return {
        success: false,
        error: error.message,
      };
    }

    if (!data.user) {
      console.error('❌ [SERVER LOGIN] No user in response');
      return {
        success: false,
        error: 'Aucun utilisateur trouvé',
      };
    }

    console.log('✅ [SERVER LOGIN] User authenticated:', data.user.id);
    console.log('🔐 [SERVER LOGIN] Revalidating paths...');
    revalidatePath('/', 'layout');
    console.log('✅ [SERVER LOGIN] SUCCESS - Returning success result');

    return {
      success: true,
      message: 'Connexion réussie',
    };

  } catch (error) {
    console.error('❌ [SERVER LOGIN] EXCEPTION:', error);
    console.error('❌ [SERVER LOGIN] Stack:', error instanceof Error ? error.stack : 'No stack');
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur de connexion',
    };
  }
}

/**
 * Action: Se déconnecter
 */
export async function logout(): Promise<AuthActionResult> {
  try {
    const supabase = await createClient();

    const { error } = await supabase.auth.signOut();

    if (error) {
      return {
        success: false,
        error: error.message,
      };
    }

    revalidatePath('/', 'layout');
    return {
      success: true,
      message: 'Déconnexion réussie',
    };

  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur de déconnexion',
    };
  }
}

/**
 * Action: Créer un nouvel utilisateur (inscription)
 */
export async function signup(
  email: string,
  password: string,
  metadata?: { nom?: string; prenom?: string; role?: string }
): Promise<AuthActionResult> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: metadata || {},
      },
    });

    if (error) {
      return {
        success: false,
        error: error.message,
      };
    }

    if (!data.user) {
      return {
        success: false,
        error: 'Erreur lors de la création du compte',
      };
    }

    return {
      success: true,
      message: 'Compte créé avec succès. Vérifiez votre email pour confirmer.',
    };

  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur de création de compte',
    };
  }
}

/**
 * Helper: Récupérer l'utilisateur actuel
 */
export async function getCurrentUser() {
  const startTime = Date.now();
  console.log('🔍 [AUTH] getCurrentUser - START');

  try {
    const supabase = await createClient();
    console.log(`⏱️  [AUTH] createClient took ${Date.now() - startTime}ms`);

    const authStart = Date.now();
    const { data: { user }, error } = await supabase.auth.getUser();
    console.log(`⏱️  [AUTH] auth.getUser took ${Date.now() - authStart}ms`);

    if (error) {
      console.error('❌ [AUTH] Erreur getCurrentUser:', error);
      return null;
    }

    console.log(`✅ [AUTH] getCurrentUser - DONE in ${Date.now() - startTime}ms - User:`, user?.id);
    return user;

  } catch (error) {
    console.error('❌ [AUTH] Erreur getCurrentUser:', error);
    return null;
  }
}

/**
 * Helper: Vérifier si l'utilisateur est authentifié
 */
export async function isAuthenticated(): Promise<boolean> {
  const user = await getCurrentUser();
  return user !== null;
}

/**
 * Helper: Rediriger vers login si non authentifié
 */
export async function requireAuth() {
  const authenticated = await isAuthenticated();

  if (!authenticated) {
    redirect('/login');
  }
}

/**
 * Helper: Récupérer le rôle de l'utilisateur actuel
 *
 * IMPORTANT: Utilise supabase.rpc() pour appeler get_user_role() SQL
 * afin d'éviter de déclencher les RLS policies sur professeur_accounts
 * (sinon boucle infinie: RLS appelle get_user_role() qui query professeur_accounts)
 */
export async function getCurrentUserRole(): Promise<'admin' | 'professeur' | 'parent' | 'admin_system' | null> {
  const startTime = Date.now();
  console.log('🔍 [AUTH] getCurrentUserRole - START');

  try {
    const supabase = await createClient();
    console.log(`⏱️  [AUTH] createClient took ${Date.now() - startTime}ms`);

    const authStart = Date.now();
    const { data: { user } } = await supabase.auth.getUser();
    console.log(`⏱️  [AUTH] auth.getUser took ${Date.now() - authStart}ms`);

    if (!user) {
      console.log('⚠️  [AUTH] No user found');
      return null;
    }

    // Appeler directement la fonction SQL get_user_role() qui BYPASS RLS
    console.log(`🔍 [AUTH] Calling RPC get_user_role() for user: ${user.id}`);
    const queryStart = Date.now();
    const { data: role, error } = await supabase.rpc('get_user_role');

    console.log(`⏱️  [AUTH] RPC get_user_role() took ${Date.now() - queryStart}ms`);

    if (error) {
      console.error('❌ [AUTH] Erreur getCurrentUserRole RPC:', error);
      return null;
    }

    const typedRole = (role as 'admin' | 'professeur' | 'parent' | 'admin_system') ?? null;
    console.log(`✅ [AUTH] getCurrentUserRole - DONE in ${Date.now() - startTime}ms - Role:`, typedRole);
    return typedRole;

  } catch (error) {
    console.error('❌ [AUTH] Erreur getCurrentUserRole:', error);
    return null;
  }
}

/**
 * Helper: Vérifier et exiger un rôle spécifique
 */
export async function requireRole(allowedRoles: Array<'admin' | 'professeur' | 'parent' | 'admin_system'>): Promise<'admin' | 'professeur' | 'parent' | 'admin_system'> {
  const role = await getCurrentUserRole();

  if (!role || !allowedRoles.includes(role)) {
    redirect('/login');
  }

  return role;
}

/**
 * Type pour le compte avec professeur inclus
 */
export type ProfesseurAccount = {
  id: string;
  user_id: string;
  professeur_id: string;
  role: string;
  actif: boolean;
  accepte_prise_en_charge?: boolean | null;
  created_at: string;
  updated_at: string;
  professeur: {
    id: string;
    nom: string;
    prenom: string;
    email: string;
    telephone: string | null;
    actif: boolean;
    created_at: string;
    updated_at: string;
  };
};

/**
 * Helper: Récupérer les informations complètes du compte
 */
export async function getCurrentAccount(): Promise<ProfesseurAccount | null> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return null;

    const { data: account, error } = await supabase
      .from('professeur_accounts')
      .select(`
        *,
        professeur:professeurs(*)
      `)
      .eq('user_id', user.id)
      .eq('actif', true)
      .single();

    if (error) {
      console.error('Erreur getCurrentAccount:', error);
      return null;
    }

    // Cast avec assertion - Supabase retourne le bon type mais TypeScript ne le voit pas
    return account as unknown as ProfesseurAccount;

  } catch (error) {
    console.error('Erreur getCurrentAccount:', error);
    return null;
  }
}
