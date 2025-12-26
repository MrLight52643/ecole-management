import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database.types";
import { isRateLimited, getClientIp, RATE_LIMITS } from "@/lib/security/rate-limit";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) => {
            // S'assurer que les cookies ont les bonnes options de sécurité et persistance
            const cookieOptions = {
              ...options,
              httpOnly: true,
              secure: process.env.NODE_ENV === 'production',
              sameSite: 'lax' as const,
              path: '/',
              // Durée de vie : 7 jours (correspond au refresh token par défaut)
              maxAge: 60 * 60 * 24 * 7,
            };
            supabaseResponse.cookies.set(name, value, cookieOptions);
          });
        },
      },
    }
  );

  // IMPORTANT: Avoid writing any logic between createServerClient and
  // supabase.auth.getUser(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.

  // Rafraîchir la session si nécessaire (auto-refresh)
  // Note: getUser() ne refresh pas automatiquement, on utilise refreshSession si besoin
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Si l'utilisateur existe, vérifier et rafraîchir la session si elle approche de l'expiration
  if (user) {
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      // Rafraîchir la session automatiquement (géré par Supabase)
      // Le SDK Supabase refresh automatiquement si le token est proche de l'expiration
      await supabase.auth.refreshSession();
    }
  }

  const pathname = request.nextUrl.pathname;

  // Rate limiting pour les routes sensibles
  const clientIp = getClientIp(request);

  // Rate limit pour login
  if (pathname.startsWith("/login") && request.method === "POST") {
    const rateLimitKey = `login:${clientIp}`;
    const isLimited = await isRateLimited(rateLimitKey, RATE_LIMITS.LOGIN);
    if (isLimited) {
      return new NextResponse(
        JSON.stringify({
          error: "Trop de tentatives de connexion. Veuillez réessayer dans 15 minutes."
        }),
        { status: 429, headers: { "Content-Type": "application/json" } }
      );
    }
  }

  // Rate limit pour inscription
  if (pathname.startsWith("/inscription") && request.method === "POST") {
    const rateLimitKey = `inscription:${clientIp}`;
    const isLimited = await isRateLimited(rateLimitKey, RATE_LIMITS.INSCRIPTION);
    if (isLimited) {
      return new NextResponse(
        JSON.stringify({
          error: "Trop de soumissions d'inscription. Veuillez réessayer dans 1 heure."
        }),
        { status: 429, headers: { "Content-Type": "application/json" } }
      );
    }
  }

  // Public routes
  const isPublicRoute =
    pathname === "/" ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/inscription");

  // Protected routes check
  if (!user && !isPublicRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // Role-based access control
  if (user && !isPublicRoute) {
    // Récupérer le rôle de l'utilisateur avec service role pour bypass RLS
    const serviceSupabase = createServerClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            // No-op for service role client
          },
        },
      }
    );

    const { data: account } = await serviceSupabase
      .from('professeur_accounts')
      .select('role, active_role, roles')
      .eq('user_id', user.id)
      .single();

    if (account) {
      const userRole = account.active_role || account.role;

      // Vérification des accès par route
      if (pathname.startsWith("/admin") && userRole !== "admin") {
        return NextResponse.redirect(new URL("/login", request.url));
      }

      if (pathname.startsWith("/prof") && userRole !== "professeur") {
        return NextResponse.redirect(new URL("/login", request.url));
      }

      if (pathname.startsWith("/parent") && userRole !== "parent") {
        return NextResponse.redirect(new URL("/login", request.url));
      }
    } else {
      // Pas de compte trouvé, rediriger vers login
      return NextResponse.redirect(new URL("/login", request.url));
    }
  }

  // IMPORTANT: Return the supabaseResponse with updated cookies
  return supabaseResponse;
}
