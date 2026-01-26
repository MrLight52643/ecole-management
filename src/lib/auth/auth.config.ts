import type { NextAuthConfig } from "next-auth"
import Credentials from "next-auth/providers/credentials"
import bcrypt from "bcryptjs"
import { Pool } from "pg"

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
          // Recuperer l'utilisateur depuis la table users
          const userResult = await pool.query(
            'SELECT id, email, password_hash FROM users WHERE email = $1',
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
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id
        token.role = user.role
        token.roles = user.roles
        token.accountId = user.accountId
        token.professeurId = user.professeurId
      }

      // Rafraîchir le rôle actif depuis la BDD (pour le switch de rôle)
      if (token.id && (trigger === 'update' || !user)) {
        try {
          const accountResult = await pool.query(
            'SELECT active_role, role FROM professeur_accounts WHERE user_id = $1',
            [token.id]
          )
          if (accountResult.rows[0]) {
            const newRole = accountResult.rows[0].active_role || accountResult.rows[0].role
            if (newRole && newRole !== token.role) {
              console.log('[AUTH] Role updated from', token.role, 'to', newRole)
              token.role = newRole
            }
          }
        } catch (error) {
          console.error('[AUTH] Error refreshing role:', error)
        }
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
    maxAge: 30 * 24 * 60 * 60, // 30 jours
  },
  secret: process.env.NEXTAUTH_SECRET,
}
