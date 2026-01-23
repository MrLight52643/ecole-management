/**
 * Script de migration des utilisateurs Supabase vers la table users locale
 *
 * Usage: npx ts-node scripts/migrate-users-from-supabase.ts
 */

import { createClient } from '@supabase/supabase-js'
import bcrypt from 'bcryptjs'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false }
})

async function migrateUsers() {
  console.log('Debut de la migration des utilisateurs...')

  // 1. Recuperer tous les utilisateurs de Supabase Auth
  const { data: authUsers, error: authError } = await supabase.auth.admin.listUsers()

  if (authError) {
    console.error('Erreur recuperation users:', authError)
    return
  }

  console.log(`${authUsers.users.length} utilisateurs trouves`)

  // 2. Pour chaque utilisateur, creer une entree dans la table users
  for (const authUser of authUsers.users) {
    // Generer un mot de passe temporaire hashe
    // Les utilisateurs devront reinitialiser leur mot de passe
    const tempPassword = 'TemporaryPassword123!'
    const passwordHash = await bcrypt.hash(tempPassword, 12)

    const { error: insertError } = await supabase
      .from('users')
      .upsert({
        id: authUser.id, // Garder le meme UUID
        email: authUser.email?.toLowerCase(),
        password_hash: passwordHash,
        email_verified: authUser.email_confirmed_at,
        created_at: authUser.created_at,
      }, {
        onConflict: 'id'
      })

    if (insertError) {
      console.error(`Erreur pour ${authUser.email}:`, insertError)
    } else {
      console.log(`✓ Migre: ${authUser.email}`)
    }
  }

  console.log('Migration terminee!')
  console.log('IMPORTANT: Les utilisateurs doivent reinitialiser leur mot de passe.')
}

migrateUsers()
