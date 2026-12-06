'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

export interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
  match?: string[];
  badge?: React.ReactNode;
}

interface MobileNavProps {
  navItems: NavItem[];
  title: string;
  emoji?: string;
  children?: React.ReactNode; // Pour le footer (logout, etc.)
  triggerBadge?: React.ReactNode;
}

export function MobileNav({ navItems, title, emoji = '🕌', children, triggerBadge }: MobileNavProps) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  const isActive = (item: NavItem) => {
    return (item.match ?? [item.href]).some(
      (prefixe) => pathname === prefixe || pathname?.startsWith(`${prefixe}/`)
    );
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="relative md:hidden">
          <Menu className="h-6 w-6" />
          {triggerBadge && <span className="absolute right-1 top-1 flex">{triggerBadge}</span>}
          <span className="sr-only">Menu</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 p-0 bg-white dark:bg-gray-950 flex flex-col h-full">
        <SheetHeader className="border-b p-4 flex-shrink-0">
          <SheetTitle className="flex items-center gap-2">
            <span className="text-2xl">{emoji}</span>
            <span>{title}</span>
          </SheetTitle>
        </SheetHeader>

        <nav className="flex-1 overflow-y-auto py-4 min-h-0">
          <div className="space-y-1 px-3">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                    active
                      ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400'
                      : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
                  )}
                >
                  <Icon className={cn('h-5 w-5 flex-shrink-0', active && 'text-green-700 dark:text-green-400')} />
                  <span>{item.label}</span>
                  {item.badge && <span className="ml-auto flex">{item.badge}</span>}
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Footer avec actions (logout, etc.) - toujours visible */}
        {children && (
          <div className="border-t p-4 flex-shrink-0 bg-gray-50 dark:bg-gray-900">
            {children}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
