import { DefaultSession, DefaultUser } from "next-auth"
import { JWT, DefaultJWT } from "next-auth/jwt"

declare module "next-auth" {
  interface Session {
    user: {
      id: string
      email: string
      role: string
      roles: string[]
      accountId?: string
      professeurId?: string
      isOperateur?: boolean
    } & DefaultSession["user"]
  }

  interface User extends DefaultUser {
    id: string
    role: string
    roles: string[]
    accountId?: string
    professeurId?: string
    isOperateur?: boolean
  }
}

declare module "next-auth/jwt" {
  interface JWT extends DefaultJWT {
    id: string
    role: string
    roles: string[]
    accountId?: string
    professeurId?: string
    isOperateur?: boolean
  }
}
