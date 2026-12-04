'use client';

import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { getHistoriquePoemeEleve, type RecitationPoeme } from '@/lib/actions/poemes';
import BarreAvancement from './barre-avancement';
import HistoriquePoeme from './historique-poeme';

// Ligne d'un eleve dans le suivi d'un poeme ; l'historique se charge a l'ouverture
export default function SuiviElevePoeme({
  poemeId,
  nbVers,
  eleve,
}: {
  poemeId: string;
  nbVers: number;
  eleve: { id: string; prenom: string; nom: string; position: number };
}) {
  const [ouvert, setOuvert] = useState(false);
  const [historique, setHistorique] = useState<RecitationPoeme[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const basculer = async () => {
    setOuvert((o) => !o);
    if (historique || ouvert) return;
    const resultat = await getHistoriquePoemeEleve(poemeId, eleve.id);
    if (resultat.success) setHistorique(resultat.data ?? []);
    else setErreur(resultat.error || 'Erreur');
  };

  return (
    <li className="py-3">
      <button type="button" onClick={basculer} className="w-full flex items-center gap-3 text-left">
        {ouvert ? (
          <ChevronDown className="h-4 w-4 text-gray-400 flex-shrink-0" />
        ) : (
          <ChevronRight className="h-4 w-4 text-gray-400 flex-shrink-0" />
        )}
        <span className="flex-1 font-medium">
          {eleve.prenom} {eleve.nom}
        </span>
        <BarreAvancement position={eleve.position} nbVers={nbVers} />
      </button>
      {ouvert && (
        <div className="pl-7 pt-2">
          {erreur ? (
            <p className="text-sm text-red-600">{erreur}</p>
          ) : historique ? (
            <HistoriquePoeme recitations={historique} />
          ) : (
            <p className="text-sm text-gray-500">Chargement...</p>
          )}
        </div>
      )}
    </li>
  );
}
