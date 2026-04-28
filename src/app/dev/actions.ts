'use server'

import { signIn } from '@/lib/auth/auth'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'

export async function devLogin(email: string): Promise<void> {
  // Protection : localhost uniquement
  const headersList = await headers()
  const host = headersList.get('host') || ''
  if (!host.includes('localhost') && !host.includes('127.0.0.1')) {
    throw new Error('Accès refusé')
  }

  // Protection : nécessite DEV_LOGIN_SECRET dans .env.local
  const devSecret = process.env.DEV_LOGIN_SECRET
  if (!devSecret) {
    throw new Error('DEV_LOGIN_SECRET non configuré')
  }

  const result = await signIn('credentials', {
    email: email.toLowerCase(),
    password: devSecret,
    redirect: false,
  })

  if (result?.error) {
    throw new Error('Compte introuvable : ' + email)
  }

  // Récupérer le rôle depuis la session pour rediriger
  const { auth } = await import('@/lib/auth/auth')
  const session = await auth()
  const role = session?.user?.role || 'parent'

  if (role === 'admin' || role === 'admin_system') redirect('/admin/dashboard')
  if (role === 'professeur') redirect('/prof/dashboard')
  redirect('/parent/dashboard')
}
