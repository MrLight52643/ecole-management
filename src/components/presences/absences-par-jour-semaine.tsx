import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

type Absence = {
  date: string;
  justifie: boolean;
  justification_statut: string | null;
};

// Absences d'un eleve par jour de la semaine (lundi -> dimanche), a passer sur tout son historique
export function AbsencesParJourSemaine({ absences }: { absences: Absence[] }) {
  const parJour = new Map<number, { libelle: string; total: number; justifiees: number; enAttente: number }>();
  absences.forEach((a) => {
    const date = new Date(`${a.date}T00:00:00`);
    const rang = (date.getDay() + 6) % 7;
    const jourSemaine = parJour.get(rang) ?? {
      libelle: format(date, 'EEEE', { locale: fr }),
      total: 0,
      justifiees: 0,
      enAttente: 0,
    };
    jourSemaine.total += 1;
    if (a.justifie) jourSemaine.justifiees += 1;
    else if (a.justification_statut === 'en_attente') jourSemaine.enAttente += 1;
    parJour.set(rang, jourSemaine);
  });
  const jours = [...parJour.entries()].sort(([a], [b]) => a - b).map(([, jourSemaine]) => jourSemaine);

  return (
    <div className="p-4 space-y-1">
      <p className="text-xs font-medium text-gray-500">Absences par jour de la semaine</p>
      {jours.map((j) => {
        const nonJustifiees = j.total - j.justifiees - j.enAttente;
        return (
          <p key={j.libelle} className="text-sm">
            <span className="font-medium capitalize">{j.libelle}</span> : {j.total} absence
            {j.total > 1 ? 's' : ''}
            <span className="text-gray-600">
              {' '}
              — {j.justifiees} justifiée{j.justifiees > 1 ? 's' : ''}, {nonJustifiees} non justifiée
              {nonJustifiees > 1 ? 's' : ''}
              {j.enAttente > 0 && `, ${j.enAttente} en attente`}
            </span>
          </p>
        );
      })}
    </div>
  );
}
