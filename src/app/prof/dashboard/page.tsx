import { Card, CardContent } from '@/components/ui/card';
import {
  getProfesseurActuel,
  getStatistiquesProfesseur,
  getPlanningSemaine,
} from '@/lib/actions/professeur';
import { getCoursAujourdhui, fermerSessionsAutomatiquement } from '@/lib/actions/sessions-cours';
import { getCurrentUserOrganisationType } from '@/lib/helpers/organisation';
import { CoursDuJour } from './cours-du-jour';
import { AFaireAujourdhui } from './a-faire-aujourdhui';
import { ElevesRisque } from './eleves-risque';
import { CetteSemaine } from './cette-semaine';

// Revalidation automatique toutes les 15 secondes (dashboard professeur)
export const revalidate = 15;

const JOURS_ORDRE = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

export default async function ProfDashboardPage() {
  // Fermer automatiquement les sessions dépassées. Reste en premier : getCoursAujourdhui
  // lit ces sessions, les paralléliser afficherait un cours déjà clôturé comme en cours.
  await fermerSessionsAutomatiquement();

  // Le planning ne sert que les jours sans cours, mais l'attendre plus bas ajoutait
  // une vague de latence : on le lance ici et on ne l'attend que si besoin.
  const planningPromise = getPlanningSemaine();

  const [professeurResult, statsResult, coursResult, orgType] = await Promise.all([
    getProfesseurActuel(),
    getStatistiquesProfesseur(),
    getCoursAujourdhui(),
    getCurrentUserOrganisationType(),
  ]);

  const professeur = professeurResult.data;
  const stats = statsResult.data;
  const coursAujourdhui = coursResult.data || [];
  const isCoran = orgType !== 'arabe';

  // Les jours sans cours, on oriente vers le prochain de la semaine
  let prochainCours: {
    jourNom: string;
    nom: string;
    horaire_debut: string | null;
    horaire_fin: string | null;
  } | null = null;

  if (coursAujourdhui.length === 0) {
    const planning = (await planningPromise).data || [];
    const jourIndex = new Date().getDay();
    const positionAujourdhui = jourIndex === 0 ? 6 : jourIndex - 1;

    for (let decalage = 1; decalage <= 7 && !prochainCours; decalage++) {
      const jour = JOURS_ORDRE[(positionAujourdhui + decalage) % 7];
      const entree = planning.find((p) => p.jour === jour && p.classes.length > 0);
      if (entree) {
        prochainCours = {
          jourNom: entree.jourNom,
          nom: entree.classes[0].nom,
          horaire_debut: entree.classes[0].horaire_debut,
          horaire_fin: entree.classes[0].horaire_fin,
        };
      }
    }
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-gray-600 dark:text-gray-400">Bonjour {professeur?.prenom}</p>

      <CoursDuJour cours={coursAujourdhui} prochainCours={prochainCours} isCoran={isCoran} />

      <AFaireAujourdhui />

      <ElevesRisque />

      <CetteSemaine />

      {/* Les chiffres ferment l'écran : ils informent, ils n'appellent aucune action */}
      <Card>
        <CardContent className="py-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-gray-600 dark:text-gray-400">
          <span>
            {stats?.nombreClasses || 0} classe{(stats?.nombreClasses || 0) > 1 ? 's' : ''}
          </span>
          <span>{stats?.nombreElevesTotal || 0} élèves</span>
          <span className="text-green-600">
            {stats?.presencesAujourdhui.presents || 0} présents aujourd&apos;hui
          </span>
          <span className="text-red-600">{stats?.presencesAujourdhui.absents || 0} absents</span>
          <span className="text-orange-600">{stats?.presencesAujourdhui.retards || 0} retards</span>
        </CardContent>
      </Card>
    </div>
  );
}
