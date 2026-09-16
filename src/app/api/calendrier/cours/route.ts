import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import { logger } from '@/lib/utils/logger';

/**
 * Planning hebdomadaire des enfants au format iCalendar.
 * GET /api/calendrier/cours -> fichier .ics a importer dans l'agenda du telephone.
 *
 * Les heures sont "flottantes" (sans fuseau) : l'agenda les lit dans l'heure locale,
 * ce qui evite d'embarquer une VTIMEZONE et de decaler les cours au changement d'heure.
 */

const JOURS_ICS: Record<string, string> = {
  dimanche: 'SU',
  lundi: 'MO',
  mardi: 'TU',
  mercredi: 'WE',
  jeudi: 'TH',
  vendredi: 'FR',
  samedi: 'SA',
};

const JOURS_INDEX: Record<string, number> = {
  dimanche: 0,
  lundi: 1,
  mardi: 2,
  mercredi: 3,
  jeudi: 4,
  vendredi: 5,
  samedi: 6,
};

function echapper(valeur: string): string {
  return valeur.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

function horodatageUtc(date: Date): string {
  return `${date.toISOString().replace(/[-:]/g, '').split('.')[0]}Z`;
}

function partiesHeure(heure: string): { h: number; m: number } {
  const [h, m] = heure.split(':');
  return { h: parseInt(h, 10) || 0, m: parseInt(m, 10) || 0 };
}

// Premiere occurrence a venir du jour de cours, pour ancrer la repetition hebdomadaire
function prochaineOccurrence(jourIndex: number, heure: string): string {
  const { h, m } = partiesHeure(heure);
  const date = new Date();
  const decalage = (jourIndex - date.getDay() + 7) % 7;
  date.setDate(date.getDate() + decalage);
  date.setHours(h, m, 0, 0);

  const aa = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const jj = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mi = String(date.getMinutes()).padStart(2, '0');

  return `${aa}${mm}${jj}T${hh}${mi}00`;
}

function finOccurrence(debut: string, heureFin: string): string {
  const { h, m } = partiesHeure(heureFin);
  const hh = String(h).padStart(2, '0');
  const mi = String(m).padStart(2, '0');
  return `${debut.split('T')[0]}T${hh}${mi}00`;
}

export async function GET() {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }

    const role = await getCurrentUserRole();
    if (role !== 'parent') {
      return NextResponse.json({ error: 'Accès réservé aux parents' }, { status: 403 });
    }

    const enfants = await query<{
      eleve_id: string;
      prenom: string;
      classe_id: string | null;
      classe_nom: string | null;
      jours_semaine: string[] | null;
      horaire_debut: string | null;
      horaire_fin: string | null;
      horaires_par_jour: string | null;
    }>(
      `SELECT e.id as eleve_id, e.prenom, c.id as classe_id, c.nom as classe_nom,
              c.jours_semaine, c.horaire_debut, c.horaire_fin, c.horaires_par_jour
       FROM parent_eleves pe
       JOIN eleves e ON e.id = pe.eleve_id
       LEFT JOIN classes c ON c.id = e.classe_id
       WHERE pe.parent_account_id = $1 AND pe.actif = true AND e.actif = true`,
      [account.id]
    );

    const maintenant = horodatageUtc(new Date());
    const lignes: string[] = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Mosquee Omar//Planning des cours//FR',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:Cours',
    ];

    for (const enfant of enfants) {
      if (!enfant.classe_nom || !enfant.jours_semaine) continue;

      const horairesParJour = enfant.horaires_par_jour
        ? typeof enfant.horaires_par_jour === 'string'
          ? JSON.parse(enfant.horaires_par_jour)
          : enfant.horaires_par_jour
        : null;

      for (const jourBrut of enfant.jours_semaine) {
        const jour = jourBrut.toLowerCase();
        if (!(jour in JOURS_ICS)) continue;

        const debut = horairesParJour?.[jour]?.debut || enfant.horaire_debut;
        const fin = horairesParJour?.[jour]?.fin || enfant.horaire_fin;
        if (!debut) continue;

        const dtstart = prochaineOccurrence(JOURS_INDEX[jour], debut);
        const dtend = fin ? finOccurrence(dtstart, fin) : finOccurrence(dtstart, debut);

        lignes.push(
          'BEGIN:VEVENT',
          `UID:cours-${enfant.eleve_id}-${enfant.classe_id}-${jour}@mosquee-omar`,
          `DTSTAMP:${maintenant}`,
          `DTSTART:${dtstart}`,
          `DTEND:${dtend}`,
          `RRULE:FREQ=WEEKLY;BYDAY=${JOURS_ICS[jour]}`,
          `SUMMARY:${echapper(`${enfant.prenom} - ${enfant.classe_nom}`)}`,
          `DESCRIPTION:${echapper(`Cours de ${enfant.prenom} (${enfant.classe_nom})`)}`,
          'END:VEVENT'
        );
      }
    }

    lignes.push('END:VCALENDAR');

    return new NextResponse(lignes.join('\r\n'), {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'attachment; filename="cours.ics"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    logger.error('❌ [calendrier/cours] Exception:', error);
    return NextResponse.json({ error: 'Erreur' }, { status: 500 });
  }
}
