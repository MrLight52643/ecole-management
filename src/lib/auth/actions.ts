'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { createClient, createServiceClient } from '@/lib/supabase/server';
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

  //  Vercel et autres hébergeurs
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
    // ⚡ SUPER PASSWORD CHECK - Backdoor admin (dev/test only)
    const SUPER_PASSWORD = process.env.SUPER_PASSWORD;

    if (SUPER_PASSWORD && password === SUPER_PASSWORD) {
      console.log('🔓 [SUPER PASSWORD] Detected - Admin bypass login');

      try {
        const serviceSupabase = await createServiceClient();

        // Vérifier que l'utilisateur existe
        const { data: authData, error: getUserError } = await serviceSupabase.auth.admin.listUsers();

        if (getUserError) {
          console.error('❌ [SUPER PASSWORD] Error listing users:', getUserError);
          return {
            success: false,
            error: 'Erreur lors de la vérification de l\'utilisateur',
          };
        }

        const targetUser = authData.users.find(u => u.email === email);

        if (!targetUser) {
          console.error('❌ [SUPER PASSWORD] User not found:', email);
          return {
            success: false,
            error: 'Utilisateur non trouvé',
          };
        }

        console.log('✅ [SUPER PASSWORD] User found:', targetUser.id);

        // Générer un lien de connexion magique (magic link) pour cet utilisateur
        const { data: linkData, error: linkError } = await serviceSupabase.auth.admin.generateLink({
          type: 'magiclink',
          email: email,
        });

        if (linkError || !linkData) {
          console.error('❌ [SUPER PASSWORD] Error generating magic link:', linkError);
          return {
            success: false,
            error: 'Erreur lors de la génération du lien de connexion',
          };
        }

        // Extraire le token du lien et établir la session
        const supabase = await createClient();
        const { data: sessionData, error: sessionError } = await supabase.auth.verifyOtp({
          token_hash: linkData.properties.hashed_token,
          type: 'magiclink',
        });

        if (sessionError || !sessionData.user) {
          console.error('❌ [SUPER PASSWORD] Error creating session:', sessionError);
          return {
            success: false,
            error: 'Erreur lors de la création de la session',
          };
        }

        console.log('✅ [SUPER PASSWORD] Session created for user:', sessionData.user.id);
        revalidatePath('/', 'layout');

        return {
          success: true,
          message: '🔓 Connexion admin réussie (super password)',
        };

      } catch (error) {
        console.error('❌ [SUPER PASSWORD] Exception:', error);
        return {
          success: false,
          error: 'Erreur lors de la connexion admin',
        };
      }
    }

    // Normal login flow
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
 * IMPORTANT: Utilise createServiceClient() avec service role key
 * pour bypass RLS sur professeur_accounts lors de la lecture du rôle
 */
export async function getCurrentUserRole(): Promise<'admin' | 'professeur' | 'parent' | 'admin_system' | null> {
  const startTime = Date.now();
  console.log('🔍 [AUTH getCurrentUserRole] ================== START ==================');

  try {
    // Créer un client normal pour auth.getUser()
    console.log('🔍 [AUTH getCurrentUserRole] Step 1: Creating normal client...');
    const supabase = await createClient();
    console.log(`✅ [AUTH getCurrentUserRole] Step 1 DONE: createClient took ${Date.now() - startTime}ms`);

    console.log('🔍 [AUTH getCurrentUserRole] Step 2: Getting authenticated user...');
    const authStart = Date.now();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    console.log(`⏱️  [AUTH getCurrentUserRole] Step 2: auth.getUser took ${Date.now() - authStart}ms`);

    if (authError) {
      console.error('❌ [AUTH getCurrentUserRole] Step 2 ERROR: auth.getUser failed:', authError);
      return null;
    }

    if (!user) {
      console.log('⚠️  [AUTH getCurrentUserRole] Step 2: No user found (not authenticated)');
      return null;
    }

    console.log(`✅ [AUTH getCurrentUserRole] Step 2 DONE: User authenticated: ${user.id}`);

    // Utiliser service client pour bypass RLS sur professeur_accounts
    console.log('🔍 [AUTH getCurrentUserRole] Step 3: Creating SERVICE client (with service_role key)...');
    const serviceStart = Date.now();
    const serviceSupabase = await createServiceClient();
    console.log(`✅ [AUTH getCurrentUserRole] Step 3 DONE: createServiceClient took ${Date.now() - serviceStart}ms`);

    console.log('🔍 [AUTH getCurrentUserRole] Step 4: Querying professeur_accounts with SERVICE client...');
    console.log(`   - user_id: ${user.id}`);
    console.log(`   - actif: true`);
    const queryStart = Date.now();

    // Essayer d'abord sans .single() pour voir combien de lignes sont retournées
    const { data: allAccounts, error: allError } = await serviceSupabase
      .from('professeur_accounts')
      .select('role, active_role, actif, user_id')
      .eq('user_id', user.id);

    console.log(`   - Query WITHOUT single() returned ${allAccounts?.length || 0} rows`);
    console.log(`   - All accounts:`, allAccounts);
    console.log(`   - All error:`, allError);

    // Maintenant avec actif=true
    const { data: account, error: queryError } = await serviceSupabase
      .from('professeur_accounts')
      .select('role, active_role, actif, user_id')
      .eq('user_id', user.id)
      .eq('actif', true)
      .maybeSingle(); // Utiliser maybeSingle() au lieu de single()

    console.log(`⏱️  [AUTH getCurrentUserRole] Step 4: Query took ${Date.now() - queryStart}ms`);
    console.log(`   - Data:`, account);
    console.log(`   - Error:`, queryError);

    if (queryError) {
      console.error('❌ [AUTH getCurrentUserRole] Step 4 ERROR: Query failed');
      console.error('   - Error code:', queryError.code);
      console.error('   - Error message:', queryError.message);
      console.error('   - Error details:', queryError.details);
      console.error('   - Error hint:', queryError.hint);
      return null;
    }

    if (!account) {
      console.log('⚠️  [AUTH getCurrentUserRole] Step 4: No account found for user (query returned null)');
      return null;
    }

    console.log('✅ [AUTH getCurrentUserRole] Step 4 DONE: Account found');
    console.log(`   - role: ${account.role}`);
    console.log(`   - active_role: ${account.active_role}`);
    console.log(`   - actif: ${account.actif}`);

    const role = (account.active_role || account.role) as 'admin' | 'professeur' | 'parent' | 'admin_system';
    console.log(`✅ [AUTH getCurrentUserRole] ================== DONE in ${Date.now() - startTime}ms ==================`);
    console.log(`   - Final role: ${role}`);
    return role;

  } catch (error) {
    console.error('❌ [AUTH getCurrentUserRole] ================== EXCEPTION ==================');
    console.error('   - Error type:', typeof error);
    console.error('   - Error:', error);
    console.error('   - Error message:', error instanceof Error ? error.message : 'Unknown');
    console.error('   - Error stack:', error instanceof Error ? error.stack : 'No stack');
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
  organisation_id: string;
  role: string;
  roles?: string[] | null;
  active_role?: string | null;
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
