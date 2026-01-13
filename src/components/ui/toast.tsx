'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ToastProps {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'destructive';
  onClose: () => void;
}

export function Toast({ title, description, variant = 'default', onClose }: ToastProps) {
  React.useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, 5000); // Auto-fermeture après 5 secondes

    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div
      className={cn(
        'pointer-events-auto w-full max-w-sm overflow-hidden rounded-lg shadow-lg ring-1 ring-black/10 dark:ring-white/10',
        variant === 'destructive'
          ? 'bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800'
          : 'bg-background border border-border'
      )}
    >
      <div className="p-4">
        <div className="flex items-start">
          <div className="flex-1">
            <p
              className={cn(
                'text-sm font-semibold',
                variant === 'destructive' ? 'text-red-800 dark:text-red-200' : 'text-foreground'
              )}
            >
              {title}
            </p>
            {description && (
              <p
                className={cn(
                  'mt-1 text-sm',
                  variant === 'destructive' ? 'text-red-700 dark:text-red-300' : 'text-muted-foreground'
                )}
              >
                {description}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="ml-4 inline-flex text-muted-foreground hover:text-foreground focus:outline-none"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function ToastContainer({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
      {children}
    </div>
  );
}
