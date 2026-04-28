import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'

// Routes publiques (pas besoin d'auth)
const publicRoutes = [
  '/login',
  '/inscription',
  '/api/auth',
  '/api/health',
  '/offline',
  '/_next',
  '/favicon.ico',
  '/manifest.json',
  '/sw.js',
]

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Route /dev : localhost uniquement
  if (pathname.startsWith('/dev')) {
    const host = request.headers.get('host') || ''
    if (!host.includes('localhost') && !host.includes('127.0.0.1')) {
      return new NextResponse(null, { status: 404 })
    }
    return NextResponse.next()
  }

  // Routes publiques : laisser passer
  if (publicRoutes.some(route => pathname.startsWith(route))) {
    return NextResponse.next()
  }

  // Verifier le token JWT
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET
  })

  // Pas de token = rediriger vers login
  if (!token) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('callbackUrl', pathname)
    return NextResponse.redirect(loginUrl)
  }

  // Verifier les permissions par role
  const userRole = token.role as string

  // Route admin : verifier role admin
  if (pathname.startsWith('/admin') && userRole !== 'admin' && userRole !== 'admin_system') {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // Route prof : verifier role prof ou admin
  if (pathname.startsWith('/prof') && !['prof', 'professeur', 'admin', 'admin_system'].includes(userRole)) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // Route parent : verifier role parent ou admin
  if (pathname.startsWith('/parent') && !['parent', 'admin', 'admin_system'].includes(userRole)) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // Redirection racine selon role
  if (pathname === '/') {
    if (userRole === 'admin' || userRole === 'admin_system') {
      return NextResponse.redirect(new URL('/admin', request.url))
    } else if (userRole === 'prof' || userRole === 'professeur') {
      return NextResponse.redirect(new URL('/prof', request.url))
    } else if (userRole === 'parent') {
      return NextResponse.redirect(new URL('/parent', request.url))
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
