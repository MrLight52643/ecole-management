'use client';

import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { logout } from '@/lib/auth/actions';
import RoleSwitcher from '@/components/role-switcher';
import type { User } from '@supabase/supabase-js';

export function AdminHeader({ user }: { user: User }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  const handleLogout = () => {
    startTransition(async () => {
      const result = await logout();

      if (result.success) {
        router.push('/login');
        router.refresh();
      }
    });
  };

  const navItems = [
    { href: '/admin/dashboard', label: 'Dashboard' },
    { href: '/admin/eleves', label: 'Élèves' },
    { href: '/admin/professeurs', label: 'Professeurs' },
    { href: '/admin/parents', label: 'Parents' },
    { href: '/admin/groupes', label: 'Groupes' },
    { href: '/admin/presences', label: 'Présences' },
    { href: '/admin/heures-professeurs', label: 'Heures Prof' },
    { href: '/admin/inscriptions', label: 'Inscriptions' },
    { href: '/admin/prises-en-charge', label: 'Prises en charge' },
    { href: '/admin/justifications', label: 'Justifications' },
    { href: '/admin/archives', label: 'Archives' },
    { href: '/admin/parametres', label: 'Paramètres' },
  ];

  return (
    <Card className="border-b rounded-none">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center space-x-8">
            <Link href="/admin/dashboard" className="flex items-center space-x-2">
              <h1 className="text-xl font-bold">
                🕌 École Coranique
              </h1>
            </Link>

            <nav className="flex items-center space-x-4">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`text-sm font-medium transition-colors hover:text-primary ${
                    pathname === item.href || pathname?.startsWith(`${item.href}/`)
                      ? 'text-foreground'
                      : 'text-muted-foreground'
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex items-center space-x-4">
            <div className="w-48">
              <RoleSwitcher />
            </div>

            <div className="text-right">
              <p className="text-sm font-medium">{user.email}</p>
              <p className="text-xs text-muted-foreground">Admin</p>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              disabled={isPending}
            >
              {isPending ? 'Déconnexion...' : 'Se déconnecter'}
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
