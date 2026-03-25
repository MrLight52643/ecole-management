'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { createBackup, restoreBackup, type BackupFile } from '@/lib/actions/operateur-backups';
import { HardDrive, Plus, RotateCcw, AlertTriangle } from 'lucide-react';

export function BackupsManager({ backups }: { backups: BackupFile[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleCreateBackup = () => {
    setMessage(null);
    startTransition(async () => {
      const result = await createBackup();
      setMessage({ type: result.success ? 'success' : 'error', text: result.message });
      if (result.success) router.refresh();
    });
  };

  const handleRestore = (backup: BackupFile) => {
    if (!confirm(`ATTENTION : Restaurer "${backup.name}" va ecraser les donnees actuelles. Continuer ?`)) return;
    if (!confirm('Derniere confirmation : cette action est IRREVERSIBLE. Etes-vous sur ?')) return;

    setMessage(null);
    startTransition(async () => {
      const result = await restoreBackup(backup.path);
      setMessage({ type: result.success ? 'success' : 'error', text: result.message });
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Button
          onClick={handleCreateBackup}
          disabled={isPending}
          className="bg-green-600 hover:bg-green-700 text-white"
        >
          <Plus className="h-4 w-4 mr-2" />
          {isPending ? 'En cours...' : 'Backup manuel'}
        </Button>
      </div>

      {message && (
        <div
          className={`px-4 py-3 rounded-md text-sm border ${
            message.type === 'success'
              ? 'bg-green-900/20 border-green-800 text-green-200'
              : 'bg-red-900/20 border-red-800 text-red-200'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="bg-gray-900 border border-gray-800 rounded-lg overflow-hidden">
        <div className="p-3 border-b border-gray-800">
          <p className="text-xs font-medium text-gray-500 uppercase">
            {backups.length} sauvegarde(s) trouvee(s)
          </p>
        </div>

        {backups.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm">
            Aucune sauvegarde trouvee dans /backups
          </div>
        ) : (
          <div className="divide-y divide-gray-800">
            {backups.map((backup) => (
              <div
                key={backup.name}
                className="flex items-center justify-between px-4 py-3 hover:bg-gray-800/30"
              >
                <div className="flex items-center gap-3">
                  <HardDrive className="h-4 w-4 text-gray-500 shrink-0" />
                  <div>
                    <p className="text-sm text-gray-200">{backup.name}</p>
                    <p className="text-xs text-gray-500">
                      {backup.size} — {new Date(backup.date).toLocaleString('fr-FR')}
                    </p>
                  </div>
                </div>
                <Button
                  onClick={() => handleRestore(backup)}
                  disabled={isPending}
                  variant="outline"
                  size="sm"
                  className="border-yellow-700 text-yellow-400 hover:bg-yellow-900/20"
                >
                  <RotateCcw className="h-3 w-3 mr-1" />
                  Restaurer
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-yellow-900/10 border border-yellow-800/50 rounded-lg p-4 flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-yellow-500 shrink-0 mt-0.5" />
        <div className="text-sm text-yellow-200/80">
          <p className="font-medium">Attention</p>
          <p className="text-xs mt-1 text-yellow-200/60">
            La restauration ecrase les donnees actuelles. Assurez-vous d'avoir un backup recent avant de restaurer.
            Les backups automatiques sont effectues quotidiennement par le conteneur postgres-backup.
          </p>
        </div>
      </div>
    </div>
  );
}
