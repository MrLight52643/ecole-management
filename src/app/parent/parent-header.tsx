'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { logout } from '@/lib/auth/actions';
import RoleSwitcher from '@/components/role-switcher';
import { useTransition } from 'react';

export default function ParentHeader() {
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  const handleLogout = () => {
    startTransition(async () => {
      await logout();
      window.location.href = '/login';
    });
  };

  const navItems = [
    { href: '/parent/dashboard', label: 'Dashboard', icon: '🏠' },
    { href: '/parent/enfants', label: 'Mes enfants', icon: '👨‍👩‍👧‍👦' },
    { href: '/parent/justifications', label: 'Justifications', icon: '📝' },
  ];

  const isActive = (href: string) => {
    if (href === '/parent/dashboard') {
      return pathname === href;
    }
    return pathname.startsWith(href);
  };

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-50 shadow-sm">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link
            href="/parent/dashboard"
            className="flex items-center space-x-2 text-lg font-semibold text-gray-900 hover:text-green-600 transition-colors"
          >
            <span className="text-2xl">🏫</span>
            <span>Espace Parent</span>
          </Link>

          {/* Navigation Desktop */}
          <nav className="hidden md:flex items-center space-x-1">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors flex items-center space-x-2 ${
                  isActive(item.href)
                    ? 'bg-green-50 text-green-700'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>

          {/* Actions */}
          <div className="flex items-center space-x-4">
            <div className="w-48 hidden sm:block">
              <RoleSwitcher />
            </div>
            <span className="text-sm text-gray-600 hidden sm:inline">
              Parent
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              disabled={isPending}
            >
              {isPending ? 'Déconnexion...' : 'Déconnexion'}
            </Button>
          </div>
        </div>

        {/* Navigation Mobile */}
        <nav className="md:hidden flex items-center space-x-1 pb-2 overflow-x-auto">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`px-3 py-1.5 rounded-md text-sm font-medium whitespace-nowrap transition-colors flex items-center space-x-1 ${
                isActive(item.href)
                  ? 'bg-green-50 text-green-700'
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
