/**
 * Affiche pendant que le serveur rend la page suivante.
 * Sans ce squelette, Next garde l'ecran precedent fige jusqu'a la reponse
 * complete : le clic semble ignore. Il sert aussi de frontiere au prefetch
 * des liens, qui ne peut rien preparer d'avance sans lui.
 */
export function SquelettePage() {
  return (
    <div className="space-y-5 animate-pulse" aria-hidden="true">
      <div className="h-4 w-40 rounded bg-gray-200 dark:bg-gray-800" />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-24 rounded-xl border border-border bg-card"
          />
        ))}
      </div>

      <div className="space-y-3 rounded-xl border border-border bg-card p-4">
        <div className="h-4 w-1/3 rounded bg-gray-200 dark:bg-gray-800" />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-10 rounded bg-gray-100 dark:bg-gray-800/60" />
        ))}
      </div>
    </div>
  );
}
