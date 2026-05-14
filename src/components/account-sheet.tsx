'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from '@/components/ui/sheet';
import { logout } from '@/lib/auth/actions';
import { House, User, GearSix } from '@phosphor-icons/react';

interface AccountSheetProps {
  userEmail?: string;
  userInitial?: string;
  dashboardHref: string;
  settingsHref: string;
  profileHref?: string;
  children: React.ReactNode;
}

export function AccountSheet({
  userEmail,
  userInitial,
  dashboardHref,
  settingsHref,
  profileHref,
  children,
}: AccountSheetProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleLogout = () => {
    startTransition(async () => {
      await logout();
      router.push('/login');
      router.refresh();
    });
  };

  return (
    <Sheet>
      <SheetTrigger asChild>{children}</SheetTrigger>
      <SheetContent side="right" className="w-[300px] p-0 flex flex-col bg-white">
        {/* Avatar + infos */}
        <div className="flex flex-col items-center gap-3 pt-12 pb-6 px-6 border-b border-gray-100">
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-amber-400 to-red-500 flex items-center justify-center border-4 border-[#e8f8f7]">
            {userInitial ? (
              <span className="text-white font-bold text-2xl leading-none">{userInitial}</span>
            ) : (
              <User size={32} color="white" />
            )}
          </div>
          {userEmail && (
            <p className="text-sm text-gray-500 text-center break-all">{userEmail}</p>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-4 py-4 space-y-1">
          <Link
            href={dashboardHref}
            className="flex items-center gap-3 px-3 py-3 rounded-xl text-sm text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <House size={18} className="text-gray-400 flex-shrink-0" />
            Accueil
          </Link>
          {profileHref ? (
            <>
              <Link
                href={profileHref}
                className="flex items-center gap-3 px-3 py-3 rounded-xl text-sm text-gray-600 hover:bg-gray-100 transition-colors"
              >
                <User size={18} className="text-gray-400 flex-shrink-0" />
                Mon Profil
              </Link>
              <Link
                href={settingsHref}
                className="flex items-center gap-3 px-3 py-3 rounded-xl text-sm text-gray-600 hover:bg-gray-100 transition-colors"
              >
                <GearSix size={18} className="text-gray-400 flex-shrink-0" />
                Paramètres
              </Link>
            </>
          ) : (
            <Link
              href={settingsHref}
              className="flex items-center gap-3 px-3 py-3 rounded-xl text-sm text-gray-600 hover:bg-gray-100 transition-colors"
            >
              <User size={18} className="text-gray-400 flex-shrink-0" />
              Mon Profil
            </Link>
          )}
        </nav>

        {/* Déconnexion */}
        <div className="px-5 pb-8">
          <button
            onClick={handleLogout}
            disabled={isPending}
            className="w-full py-3.5 rounded-2xl bg-red-50 text-red-500 font-semibold text-sm hover:bg-red-100 transition-colors disabled:opacity-50"
          >
            {isPending ? 'Déconnexion...' : 'Se déconnecter'}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
