'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export type AuthActionResult = {
  success: boolean;
  error?: string;
  message?: string;
};

/**
 * Action: Se connecter avec email/password
 */
export async function login(email: string, password: string): Promise<AuthActionResult> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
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
        error: 'Aucun utilisateur trouvé',
      };
    }

    revalidatePath('/', 'layout');
    return {
      success: true,
      message: 'Connexion réussie',
    };

  } catch (error) {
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
  try {
    const supabase = await createClient();

    const { data: { user }, error } = await supabase.auth.getUser();

    if (error) {
      console.error('Erreur getCurrentUser:', error);
      return null;
    }

    return user;

  } catch (error) {
    console.error('Erreur getCurrentUser:', error);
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
 */
export async function getCurrentUserRole(): Promise<'admin' | 'professeur' | 'parent' | null> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return null;

    const { data: account, error } = await supabase
      .from('professeur_accounts')
      .select('role')
      .eq('user_id', user.id)
      .eq('actif', true)
      .single();

    if (error) {
      console.error('Erreur getCurrentUserRole:', error);
      return null;
    }

    return (account?.role as 'admin' | 'professeur' | 'parent') ?? null;

  } catch (error) {
    console.error('Erreur getCurrentUserRole:', error);
    return null;
  }
}

/**
 * Helper: Vérifier et exiger un rôle spécifique
 */
export async function requireRole(allowedRoles: Array<'admin' | 'professeur' | 'parent'>): Promise<'admin' | 'professeur' | 'parent'> {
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
