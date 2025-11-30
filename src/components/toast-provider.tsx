'use client';

import { useEffect, useState } from 'react';
import { Toast, ToastContainer } from '@/components/ui/toast';
import { listeners, toastsList, type ToastItem } from '@/hooks/use-toast';

export function ToastProvider() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    listeners.add(setToasts);
    return () => {
      listeners.delete(setToasts);
    };
  }, []);

  const removeToast = (id: string) => {
    const updatedToasts = toastsList.filter((t) => t.id !== id);
    listeners.forEach((listener) => listener(updatedToasts));
  };

  return (
    <ToastContainer>
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          id={toast.id}
          title={toast.title}
          description={toast.description}
          variant={toast.variant}
          onClose={() => removeToast(toast.id)}
        />
      ))}
    </ToastContainer>
  );
}
