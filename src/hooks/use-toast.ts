// Hook toast pour les notifications
// Les toasts s'affichent en haut à droite et ne bloquent pas les modals

export type ToastProps = {
  title: string;
  description?: string;
  variant?: 'default' | 'destructive';
};

export type ToastItem = ToastProps & {
  id: string;
};

let toastCount = 0;
export const listeners = new Set<(toasts: ToastItem[]) => void>();
export let toastsList: ToastItem[] = [];

function addToast(toast: ToastProps) {
  const id = `toast-${++toastCount}`;
  const newToast = { ...toast, id };
  toastsList = [...toastsList, newToast];
  listeners.forEach((listener) => listener(toastsList));

  // Auto-remove après 5 secondes
  setTimeout(() => {
    removeToast(id);
  }, 5000);
}

function removeToast(id: string) {
  toastsList = toastsList.filter((t) => t.id !== id);
  listeners.forEach((listener) => listener(toastsList));
}

export function useToast() {
  return {
    toast: addToast,
  };
}
