import { Wrench } from '@phosphor-icons/react/dist/ssr';
import { logout } from '@/lib/auth/actions';

export function MaintenanceScreen({ fin, message }: { fin: string | null; message: string | null }) {
  const finLisible = fin
    ? new Date(fin).toLocaleString('fr-FR', {
        timeZone: 'Europe/Paris',
        dateStyle: 'full',
        timeStyle: 'short',
      })
    : null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f5f6fa] dark:bg-gray-950 px-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-gray-900 p-8 text-center shadow-sm">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[#2dc5b2]/10">
          <Wrench size={28} className="text-[#2dc5b2]" />
        </div>
        <h1 className="text-xl font-semibold text-gray-900 dark:text-gray-100">Maintenance en cours</h1>
        <p className="mt-3 whitespace-pre-line text-sm text-gray-600 dark:text-gray-400">
          {message || 'L\'application est momentanément indisponible. Merci de réessayer plus tard.'}
        </p>
        {finLisible && (
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            Retour prévu : <span className="font-medium">{finLisible}</span>
          </p>
        )}
        <form action={logout} className="mt-6">
          <button
            type="submit"
            className="text-sm font-medium text-gray-500 hover:text-gray-900 dark:hover:text-gray-100"
          >
            Se déconnecter
          </button>
        </form>
      </div>
    </div>
  );
}
