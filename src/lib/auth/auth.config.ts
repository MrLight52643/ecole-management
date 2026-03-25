import type { NextAuthConfig } from "next-auth"
import Credentials from "next-auth/providers/credentials"
import bcrypt from "bcryptjs"
import { Pool } from "pg"
import { cookies } from "next/headers"

// Pool de connexion PostgreSQL
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
})

export const authConfig: NextAuthConfig = {
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        console.log('[AUTH] authorize called with email:', credentials?.email)

        if (!credentials?.email || !credentials?.password) {
          console.log('[AUTH] Missing credentials')
          return null
        }

        const email = (credentials.email as string).toLowerCase()
        const password = credentials.password as string

        try {
          // Verifier si c'est l'operateur (super-admin technique)
          const operatorEmail = process.env.OPERATOR_EMAIL?.toLowerCase()
          const operatorPasswordHash = process.env.OPERATOR_PASSWORD_HASH

          if (operatorEmail && operatorPasswordHash && email === operatorEmail) {
            const isOperatorValid = await bcrypt.compare(password, operatorPasswordHash)
            if (isOperatorValid) {
              console.log('[AUTH] Operator login successful')
              return {
                id: 'operateur',
                email: operatorEmail,
                role: 'operateur',
                roles: ['operateur'],
                isOperateur: true,
              }
            }
            // Mot de passe operateur incorrect, ne pas fallback sur la DB
            console.log('[AUTH] Operator password invalid')
            return null
          }

          // Recuperer l'utilisateur depuis la table users
          const userResult = await pool.query(
            'SELECT id, email, password_hash FROM users WHERE LOWER(email) = $1',
            [email]
          )

          console.log('[AUTH] User query result:', { found: userResult.rows.length > 0 })

          if (userResult.rows.length === 0) {
            console.log('[AUTH] User not found')
            return null
          }

          const user = userResult.rows[0]

          // Verifier le mot de passe
          const isValid = await bcrypt.compare(password, user.password_hash)
          console.log('[AUTH] Password valid:', isValid)

          if (!isValid) {
            return null
          }

          // Recuperer le role depuis professeur_accounts
          const accountResult = await pool.query(
            'SELECT id, role, roles, active_role, professeur_id FROM professeur_accounts WHERE user_id = $1',
            [user.id]
          )

          const account = accountResult.rows[0]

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
        token.isOperateur = user.isOperateur || false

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
        session.user.isOperateur = token.isOperateur as boolean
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
    maxAge: 7 * 24 * 60 * 60, // 7 jours max (limité à 1h si "rester connecté" non coché)
  },
  secret: process.env.NEXTAUTH_SECRET,
}
