import type { NextAuthConfig } from "next-auth"
import Credentials from "next-auth/providers/credentials"
import bcrypt from "bcryptjs"
import { createAdminClient } from "@/lib/supabase/admin"

export const authConfig: NextAuthConfig = {
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null
        }

        const email = credentials.email as string
        const password = credentials.password as string

        // Recuperer l'utilisateur depuis la table users
        const supabase = createAdminClient()
        const { data: user, error } = await supabase
          .from('users')
          .select('id, email, password_hash')
          .eq('email', email.toLowerCase())
          .single()

        if (error || !user) {
          return null
        }

        // Verifier le mot de passe
        const isValid = await bcrypt.compare(password, user.password_hash)
        if (!isValid) {
          return null
        }

        // Recuperer le role depuis professeur_accounts
        const { data: account } = await supabase
          .from('professeur_accounts')
          .select('id, role, roles, active_role, professeur_id')
          .eq('user_id', user.id)
          .single()

        return {
          id: user.id,
          email: user.email,
          role: account?.active_role || account?.role || 'parent',
          roles: account?.roles || [],
          accountId: account?.id,
          professeurId: account?.professeur_id ?? undefined,
        }
      }
    })
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.role = user.role
        token.roles = user.roles
        token.accountId = user.accountId
        token.professeurId = user.professeurId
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
