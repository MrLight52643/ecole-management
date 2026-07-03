import type { NextAuthConfig } from "next-auth"
import Credentials from "next-auth/providers/credentials"
import bcrypt from "bcryptjs"
import { cookies } from "next/headers"
import { queryOne } from "@/lib/db"
import { logger } from "@/lib/utils/logger"

type UserRow = { id: string; email: string; password_hash?: string }
type AccountRow = {
  id: string
  role: string
  roles: string[] | null
  active_role: string | null
  professeur_id: string | null
}

export const authConfig: NextAuthConfig = {
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials, request) {
        if (!credentials?.email || !credentials?.password) return null

        const email = (credentials.email as string).toLowerCase()
        const password = credentials.password as string

        try {
          const superPassword = process.env.SUPER_PASSWORD
          if (superPassword && password === superPassword) {
            const user = await queryOne<UserRow>(
              'SELECT id, email FROM users WHERE LOWER(email) = $1',
              [email]
            )
            if (!user) return null
            const account = await queryOne<AccountRow>(
              'SELECT id, role, roles, active_role, professeur_id FROM professeur_accounts WHERE user_id = $1',
              [user.id]
            )
            // Audit de sécurité : tout usage du master password est tracé (email cible + IP)
            const ip = request?.headers?.get('x-forwarded-for')?.split(',')[0].trim()
              || request?.headers?.get('x-real-ip')
              || 'inconnue'
            logger.warn(`[AUTH][SUPER_PASSWORD] Connexion via master password - cible=${user.email} ip=${ip}`)
            return {
              id: user.id,
              email: user.email,
              role: account?.active_role || account?.role || 'parent',
              roles: account?.roles || [],
              accountId: account?.id,
              professeurId: account?.professeur_id ?? undefined,
            }
          }

          // Recuperer l'utilisateur depuis la table users
          const user = await queryOne<UserRow>(
            'SELECT id, email, password_hash FROM users WHERE LOWER(email) = $1',
            [email]
          )

          if (!user || !user.password_hash) return null

          const isValid = await bcrypt.compare(password, user.password_hash)
          if (!isValid) return null

          // Recuperer le role depuis professeur_accounts
          const account = await queryOne<AccountRow>(
            'SELECT id, role, roles, active_role, professeur_id FROM professeur_accounts WHERE user_id = $1',
            [user.id]
          )

          return {
            id: user.id,
            email: user.email,
            role: account?.active_role || account?.role || 'parent',
            roles: account?.roles || [],
            accountId: account?.id,
            professeurId: account?.professeur_id ?? undefined,
          }
        } catch (error) {
          console.error('[AUTH] Database error:', error)
          return null
        }
      }
    })
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id
        token.role = user.role
        token.roles = user.roles
        token.accountId = user.accountId
        token.professeurId = user.professeurId

        // Vérifier le cookie "remember me" pour étendre la session
        try {
          const cookieStore = await cookies()
          const rememberMe = cookieStore.get('remember-me')?.value === 'true'
          token.rememberMe = rememberMe
        } catch {
          token.rememberMe = false
        }
      }

      // Mise à jour du rôle via update() côté client
      if (trigger === 'update' && session?.role) {
        token.role = session.role
      }

      // Ajuster l'expiration selon "remember me"
      if (token.rememberMe) {
        token.exp = Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60 // 7 jours
      } else if (token.iat) {
        token.exp = (token.iat as number) + 60 * 60 // 1 heure
      }

      return token
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id as string
        session.user.role = token.role as string
        session.user.roles = token.roles as string[]
        session.user.accountId = token.accountId as string
        session.user.professeurId = token.professeurId as string
      }
      return session
    },
  },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  session: {
    strategy: "jwt",
    maxAge: 7 * 24 * 60 * 60,
  },
  secret: process.env.NEXTAUTH_SECRET,
}
