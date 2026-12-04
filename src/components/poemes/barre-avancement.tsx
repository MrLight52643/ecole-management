// Ou l'eleve s'est arrete : « vers 34 / 61 » et une barre de progression
export default function BarreAvancement({ position, nbVers }: { position: number; nbVers: number }) {
  const pourcentage = Math.min(100, Math.round((position / nbVers) * 100));
  const termine = position >= nbVers;

  return (
    <div className="space-y-1 min-w-[8rem]">
      <p className="text-sm">
        {position === 0 ? (
          <span className="text-gray-500">Pas encore commencé</span>
        ) : termine ? (
          <span className="font-medium text-green-700 dark:text-green-400">Terminé ({nbVers} vers)</span>
        ) : (
          <>
            Vers <span className="font-semibold">{position}</span> / {nbVers}
          </>
        )}
      </p>
      <div className="h-2 bg-gray-200 dark:bg-gray-800 rounded-full overflow-hidden">
        <div
          className={`h-full transition-all ${termine ? 'bg-green-600' : 'bg-green-500'}`}
          style={{ width: `${pourcentage}%` }}
        />
      </div>
    </div>
  );
}
