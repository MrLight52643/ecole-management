'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Trash2, UserX } from 'lucide-react';
import {
  ajouterAbsenceProfesseur,
  supprimerAbsenceProfesseur,
  type AbsenceProfesseur,
} from '@/lib/actions/professeurs-admin';

type Props = {
  absences: AbsenceProfesseur[];
  professeurs: { id: string; prenom: string; nom: string }[];
};

export function AbsencesProfesseurs({ absences, professeurs }: Props) {
  const [professeurId, setProfesseurId] = useState('');
  const [date, setDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [motif, setMotif] = useState('');
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const ajouter = () => {
    if (!professeurId || !date) return;
    startTransition(async () => {
      const result = await ajouterAbsenceProfesseur({ professeur_id: professeurId, date, motif });
      if (!result.success) {
        toast.error(result.error || "Erreur lors de l'enregistrement");
        return;
      }
      toast.success('Absence enregistrée');
      setMotif('');
      router.refresh();
    });
  };

  const supprimer = (id: string) => {
    startTransition(async () => {
      const result = await supprimerAbsenceProfesseur(id);
      if (!result.success) {
        toast.error(result.error || 'Erreur lors de la suppression');
        return;
      }
      router.refresh();
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserX className="h-5 w-5 text-red-500" />
          Professeurs absents
        </CardTitle>
        <CardDescription>
          Par défaut, tous les professeurs sont présents. Notez ici une absence, à titre d&apos;information.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr_auto] sm:items-end">
          <div className="space-y-1">
            <Label>Professeur</Label>
            <Select value={professeurId} onValueChange={setProfesseurId}>
              <SelectTrigger>
                <SelectValue placeholder="Choisir un professeur" />
              </SelectTrigger>
              <SelectContent>
                {professeurs.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.prenom} {p.nom}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="date-absence-prof">Date</Label>
            <Input id="date-absence-prof" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="motif-absence-prof">Motif (facultatif)</Label>
            <Input id="motif-absence-prof" value={motif} onChange={(e) => setMotif(e.target.value)} />
          </div>
          <Button onClick={ajouter} disabled={isPending || !professeurId || !date}>
            Marquer absent
          </Button>
        </div>

        {absences.length === 0 ? (
          <p className="text-sm text-gray-600">Aucune absence de professeur enregistrée</p>
        ) : (
          <div className="divide-y">
            {absences.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="font-medium">
                    {a.prenom} {a.nom}
                  </p>
                  <p className="text-sm text-gray-600">
                    {format(new Date(`${a.date}T00:00:00`), 'EEEE d MMMM yyyy', { locale: fr })}
                    {a.motif && ` · ${a.motif}`}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                  disabled={isPending}
                  onClick={() => supprimer(a.id)}
                  aria-label="Retirer l'absence"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
