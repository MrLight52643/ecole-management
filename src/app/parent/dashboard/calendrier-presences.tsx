'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { useState, useEffect } from 'react';
import { dateLocale } from '@/lib/utils/dates';

type PresenceCalendrier = {
  date: string;
  eleve_id: string;
  eleve_prenom: string;
  eleve_nom: string;
  statut: string;
  justifie: boolean;
};

type Props = {
  presencesInitiales: PresenceCalendrier[];
};

const joursSemaine = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const moisNoms = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
];

export default function CalendrierPresences({ presencesInitiales }: Props) {
  const [presences, setPresences] = useState(presencesInitiales);
  const [moisActuel, setMoisActuel] = useState(new Date().getMonth());
  const [anneeActuelle, setAnneeActuelle] = useState(new Date().getFullYear());
  const [loading, setLoading] = useState(false);

  // Générer les jours du mois
  const genererJoursMois = () => {
    const premierJour = new Date(anneeActuelle, moisActuel, 1);
    const dernierJour = new Date(anneeActuelle, moisActuel + 1, 0);
    const joursAvant = (premierJour.getDay() + 6) % 7; // Lundi = 0
    const totalJours = dernierJour.getDate();

    const jours = [];

    // Jours vides avant le premier du mois
    for (let i = 0; i < joursAvant; i++) {
      jours.push({ jour: null, presences: [] });
    }

    // Jours du mois
    for (let i = 1; i <= totalJours; i++) {
      const dateStr = `${anneeActuelle}-${String(moisActuel + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      const presencesJour = presences.filter(p => p.date === dateStr);
      jours.push({ jour: i, presences: presencesJour, date: dateStr });
    }

    return jours;
  };

  const changerMois = async (delta: number) => {
    let newMois = moisActuel + delta;
    let newAnnee = anneeActuelle;

    if (newMois < 0) {
      newMois = 11;
      newAnnee -= 1;
    } else if (newMois > 11) {
      newMois = 0;
      newAnnee += 1;
    }

    setMoisActuel(newMois);
    setAnneeActuelle(newAnnee);

    // Charger les données du nouveau mois
    setLoading(true);
    try {
      const { getPresencesMoisCalendrier } = await import('@/lib/actions/parent');
      const result = await getPresencesMoisCalendrier(newMois, newAnnee);
      if (result.success && result.data) {
        setPresences(result.data);
      }
    } catch (e) {
      console.error('Erreur chargement calendrier', e);
    }
    setLoading(false);
  };

  const jours = genererJoursMois();

  // Couleurs selon statut
  const getJourStyle = (presencesJour: PresenceCalendrier[]) => {
    if (presencesJour.length === 0) return 'bg-white';

    const hasAbsence = presencesJour.some(p => p.statut === 'absent');
    const hasRetard = presencesJour.some(p => p.statut === 'retard');
    const allPresent = presencesJour.every(p => p.statut === 'present');

    if (hasAbsence) return 'bg-red-100 border-red-300';
    if (hasRetard) return 'bg-yellow-100 border-yellow-300';
    if (allPresent) return 'bg-green-100 border-green-300';
    return 'bg-gray-50';
  };

  const aujourd_hui = new Date();
  const estAujourdHui = (jour: number | null, date?: string) => {
    if (!jour) return false;
    return date === dateLocale(aujourd_hui);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-lg flex items-center gap-2">
          <Calendar className="h-5 w-5 text-purple-600" />
          Calendrier des présences
        </CardTitle>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => changerMois(-1)} disabled={loading}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm font-medium min-w-[120px] text-center">
            {moisNoms[moisActuel]} {anneeActuelle}
          </span>
          <Button variant="ghost" size="icon" onClick={() => changerMois(1)} disabled={loading}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {/* En-têtes jours */}
        <div className="grid grid-cols-7 gap-1 mb-2">
          {joursSemaine.map(j => (
            <div key={j} className="text-center text-xs font-medium text-gray-500 py-1">
              {j}
            </div>
          ))}
        </div>

        {/* Grille du calendrier */}
        <div className="grid grid-cols-7 gap-1">
          {jours.map((j, idx) => (
            <div
              key={idx}
              className={`
                aspect-square p-1 rounded border text-center relative
                ${j.jour ? getJourStyle(j.presences) : 'bg-transparent border-transparent'}
                ${estAujourdHui(j.jour, j.date) ? 'ring-2 ring-blue-500' : ''}
                ${loading ? 'opacity-50' : ''}
              `}
            >
              {j.jour && (
                <>
                  <span className="text-xs font-medium">{j.jour}</span>
                  {j.presences.length > 0 && (
                    <div className="absolute bottom-0.5 left-1/2 transform -translate-x-1/2 flex gap-0.5">
                      {j.presences.some(p => p.statut === 'absent') && (
                        <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                      )}
                      {j.presences.some(p => p.statut === 'retard') && (
                        <span className="w-1.5 h-1.5 rounded-full bg-yellow-500" />
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          ))}
        </div>

        {/* Légende */}
        <div className="flex flex-wrap gap-4 mt-4 pt-3 border-t text-xs">
          <div className="flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-green-100 border border-green-300" />
            <span className="text-gray-600">Présent</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-yellow-100 border border-yellow-300" />
            <span className="text-gray-600">Retard</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-red-100 border border-red-300" />
            <span className="text-gray-600">Absent</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
