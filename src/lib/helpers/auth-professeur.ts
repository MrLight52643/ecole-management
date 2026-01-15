'use server';

import { createClient } from '@/lib/supabase/server';

/**
 * Récupère l'ID du professeur connecté
 */
export async function getCurrentProfesseurId(): Promise<string | null> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return null;
  }

  const { data: accountData } = await supabase
    .from('professeur_accounts')
    .select('professeur_id')
    .eq('user_id', user.id)
    .maybeSingle();

  return accountData?.professeur_id || null;
}
