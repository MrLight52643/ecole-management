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
