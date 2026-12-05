'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Check, RotateCcw, ScrollText, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  noterRecitationPoeme,
  supprimerRecitationPoeme,
  type EleveSeancePoeme,
  type Poeme,
  type ResultatPoeme,
} from '@/lib/actions/poemes';
import BarreAvancement from '@/components/poemes/barre-avancement';

function premierVers(position: number, nbVers: number): number {
  return Math.min(position + 1, nbVers);
}

// Enregistré tout de suite, à part de la récitation : à noter avant la note de récitation,
// qui fait passer à l'élève suivant
export default function BlocPoemeSeance({
  poeme,
  eleve,
  onMaj,
}: {
  poeme: Poeme;
  eleve: EleveSeancePoeme;
  onMaj: (eleve: EleveSeancePoeme) => void;
}) {
  const nbVers = poeme.nb_vers;
  const [versDebut, setVersDebut] = useState(() => premierVers(eleve.position, nbVers));
  const [versFin, setVersFin] = useState(() => premierVers(eleve.position, nbVers));
  const [enCours, setEnCours] = useState(false);

  const borner = (v: number) => Math.max(1, Math.min(nbVers, Math.round(v) || 1));

  const noter = async (resultat: ResultatPoeme) => {
    if (versFin < versDebut) {
      toast.error('Le vers de fin doit suivre le vers de début');
      return;
    }
    setEnCours(true);
    const res = await noterRecitationPoeme({ poemeId: poeme.id, eleveId: eleve.id, versDebut, versFin, resultat });
    setEnCours(false);
    if (!res.success || !res.data) {
      toast.error(res.error || "Erreur lors de l'enregistrement");
      return;
    }
    const position = resultat === 'recite' ? res.data.vers_fin : eleve.position;
    onMaj({ ...eleve, position, recitations_du_jour: [...eleve.recitations_du_jour, res.data] });
    setVersDebut(premierVers(position, nbVers));
    setVersFin(premierVers(position, nbVers));
    toast.success(`Poème : ${resultat === 'recite' ? 'récité' : 'à refaire'}`);
  };

  const annuler = async (recitationId: string) => {
    setEnCours(true);
    const res = await supprimerRecitationPoeme(recitationId);
    setEnCours(false);
    if (!res.success) {
      toast.error(res.error || "Erreur lors de l'annulation");
      return;
    }
    const position = res.data?.position ?? eleve.position;
    onMaj({
      ...eleve,
      position,
      recitations_du_jour: eleve.recitations_du_jour.filter((r) => r.id !== recitationId),
    });
    setVersDebut(premierVers(position, nbVers));
    setVersFin(premierVers(position, nbVers));
  };

  return (
    <div className="rounded-lg border border-border p-3 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-medium min-w-0">
          <ScrollText className="h-4 w-4 flex-shrink-0" />
          <span className="truncate">{poeme.titre}</span>
        </p>
        <BarreAvancement position={eleve.position} nbVers={nbVers} />
      </div>

      {eleve.recitations_du_jour.map((r) => (
        <div key={r.id} className="flex items-center gap-2 text-sm">
          <span className="flex-1">
            Vers {r.vers_debut}
            {r.vers_fin !== r.vers_debut && ` à ${r.vers_fin}`} ·{' '}
            <span className={r.resultat === 'recite' ? 'text-green-700' : 'text-red-700'}>
              {r.resultat === 'recite' ? 'Récité' : 'À refaire'}
            </span>
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Annuler ce passage"
            disabled={enCours}
            onClick={() => annuler(r.id)}
          >
            <Trash2 className="h-4 w-4 text-red-600" />
          </Button>
        </div>
      ))}

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label htmlFor="poeme-vers-debut" className="text-xs">Du vers</Label>
          <Input
            id="poeme-vers-debut"
            type="number"
            inputMode="numeric"
            min={1}
            max={nbVers}
            className="text-center"
            value={versDebut}
            onChange={(e) => {
              const v = borner(Number(e.target.value));
              setVersDebut(v);
              setVersFin((f) => Math.max(f, v));
            }}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="poeme-vers-fin" className="text-xs">Au vers (sur {nbVers})</Label>
          <Input
            id="poeme-vers-fin"
            type="number"
            inputMode="numeric"
            min={1}
            max={nbVers}
            className="text-center"
            value={versFin}
            onChange={(e) => setVersFin(borner(Number(e.target.value)))}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          className="border-red-300 text-red-700 hover:bg-red-50"
          disabled={enCours}
          onClick={() => noter('a_refaire')}
        >
          <RotateCcw className="h-4 w-4 mr-2" />
          À refaire
        </Button>
        <Button className="bg-green-600 hover:bg-green-700" disabled={enCours} onClick={() => noter('recite')}>
          <Check className="h-4 w-4 mr-2" />
          Récité
        </Button>
      </div>
    </div>
  );
}
