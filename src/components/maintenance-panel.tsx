'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { setMaintenance, type EtatMaintenance } from '@/lib/actions/maintenance';

// ISO (UTC) -> valeur d'un input datetime-local dans le fuseau du navigateur
function versChampLocal(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function versIso(local: string): string | null {
  return local ? new Date(local).toISOString() : null;
}

export function MaintenancePanel({ etat }: { etat: EtatMaintenance }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(etat.active);
  const [debut, setDebut] = useState(versChampLocal(etat.debut));
  const [fin, setFin] = useState(versChampLocal(etat.fin));
  const [message, setMessage] = useState(etat.message ?? '');

  const enregistrer = async (reglages: { active: boolean; debut: string; fin: string }) => {
    setLoading(true);
    const result = await setMaintenance({
      active: reglages.active,
      debut: versIso(reglages.debut),
      fin: versIso(reglages.fin),
      message,
    });
    setLoading(false);
    if (!result.success) {
      toast.error(result.error || 'Erreur');
      return false;
    }
    toast.success('Maintenance mise à jour');
    router.refresh();
    return true;
  };

  const basculer = async (value: boolean) => {
    if (await enregistrer({ active: value, debut, fin })) setActive(value);
  };

  const annulerProgrammation = async () => {
    if (await enregistrer({ active, debut: '', fin: '' })) {
      setDebut('');
      setFin('');
    }
  };

  return (
    <div className="mb-6 rounded-xl border border-orange-200 bg-orange-50 dark:border-orange-900 dark:bg-orange-950/30 p-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">Mode maintenance</h2>
          <p className="text-xs text-gray-600 dark:text-gray-400">
            {etat.enCours
              ? 'En cours : l’application est bloquée pour tous les autres comptes.'
              : 'Inactif : l’application est accessible normalement.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="maintenance-active" className="text-sm">Activer maintenant</Label>
          <Switch id="maintenance-active" checked={active} onCheckedChange={basculer} disabled={loading} />
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="maintenance-debut" className="text-xs">Début programmé</Label>
          <Input id="maintenance-debut" type="datetime-local" value={debut} onChange={(e) => setDebut(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="maintenance-fin" className="text-xs">Fin prévue</Label>
          <Input id="maintenance-fin" type="datetime-local" value={fin} onChange={(e) => setFin(e.target.value)} />
        </div>
      </div>

      <div className="mt-3 space-y-1">
        <Label htmlFor="maintenance-message" className="text-xs">Message affiché</Label>
        <Textarea
          id="maintenance-message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="L'application est momentanément indisponible. Merci de réessayer plus tard."
          rows={3}
        />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => enregistrer({ active, debut, fin })} disabled={loading}>
          Enregistrer
        </Button>
        {(etat.debut || etat.fin) && (
          <Button size="sm" variant="outline" onClick={annulerProgrammation} disabled={loading}>
            Annuler la programmation
          </Button>
        )}
      </div>
    </div>
  );
}
