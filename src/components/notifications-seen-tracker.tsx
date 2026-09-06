'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { marquerNotificationsConsultees } from '@/lib/actions/notifications';

/**
 * Signale les pages consultees pour stopper les relances de notifications
 */
export function NotificationsSeenTracker() {
  const pathname = usePathname();

  useEffect(() => {
    marquerNotificationsConsultees(pathname);
  }, [pathname]);

  return null;
}
