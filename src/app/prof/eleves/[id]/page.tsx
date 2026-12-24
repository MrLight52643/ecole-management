import { notFound } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BackButton } from '@/components/ui/back-button';
import { getMesClasses, getElevesClasse } from '@/lib/actions/professeur';
import { query } from '@/lib/db';
import { ArrowLeft } from 'lucide-react';
import { getProxiedImageUrl } from '@/lib/utils/image';
import { PhotoLightbox } from './photo-lightbox';
import ProgressionPaliers from '@/components/shared/progression-paliers';
import ResultatsControles from '@/components/shared/resultats-controles';
import BilansEleve from '@/components/bilans/bilans-eleve';
import HistoriqueActiviteEleve from '@/components/shared/historique-activite-eleve';
import { getHistoriqueActiviteEleve } from '@/lib/actions/historique-eleve';
import { dateLocale } from '@/lib/utils/dates';
import { getAnneeScolaireCourante } from '@/lib/utils/cycle-scolaire-helpers';
import HistoriquePresences, { type PresenceHistorique } from '@/app/admin/eleves/[id]/historique-presences';
import { PeriodeSelector, type PeriodeHistorique } from '@/app/admin/eleves/[id]/periode-selector';

export default async function ProfEleveDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ periode?: string }>;
}) {
  const { id: eleveId } = await params;
  const { periode: periodeParam } = await searchParams;
  const periode: PeriodeHistorique =
    periodeParam === 'annee' || periodeParam === 'tout' ? periodeParam : '30j';

  // Récupérer toutes les classes du professeur
  const classesResult = await getMesClasses();
  const mesClasses = classesResult.data || [];

  // Chercher l'élève dans les classes du professeur
  let eleve = null;
  let classeEleve = null;

  for (const classe of mesClasses) {
    const elevesResult = await getElevesClasse(classe.id);
    const eleves = elevesResult.data || [];
    const found = eleves.find((e) => e.id === eleveId);

    if (found) {
      eleve = found;
      classeEleve = classe;
      break;
    }
  }

  // Si l'élève n'est pas trouvé ou n'appartient pas aux classes du prof
  if (!eleve || !classeEleve) {
    notFound();
  }

  // Récupérer les présences sur la période choisie, avec les justificatifs parents
  let dateDebut: string | null = null;
  if (periode === '30j') {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    dateDebut = dateLocale(thirtyDaysAgo);
  } else if (periode === 'annee') {
    dateDebut = `${getAnneeScolaireCourante().split('-')[0]}-09-01`;
  }
  const periodeLabel =
    periode === 'annee' ? 'Année scolaire en cours' : periode === 'tout' ? 'Tout l\'historique' : '30 derniers jours';

  const presences = await query<PresenceHistorique>(
    `SELECT p.id, p.statut, p.date, p.justifie, p.motif_justification, p.duree_retard,
       j.motif AS justif_motif, j.statut AS justif_statut, j.date_demande AS justif_date,
       j.raison_refus AS justif_raison_refus, j.pieces_jointes AS justif_pieces_jointes,
       ap.motif AS prevue_motif, ap.statut AS prevue_statut, ap.date_demande AS prevue_date
     FROM presences p
     LEFT JOIN LATERAL (
       SELECT motif, statut, date_demande, raison_refus, pieces_jointes
       FROM justifications WHERE presence_id = p.id
       ORDER BY date_demande DESC LIMIT 1
     ) j ON true
     LEFT JOIN absences_prevues ap ON ap.presence_id = p.id
     WHERE p.eleve_id = $1 AND ($2::date IS NULL OR p.date >= $2::date)
     ORDER BY p.date DESC`,
    [eleveId, dateDebut]
  );

  // Calculer statistiques
  const presents_uniquement = presences?.filter((p) => p.statut === 'present').length || 0;
  const absents_count = presences?.filter((p) => p.statut === 'absent').length || 0;
  const retards_count = presences?.filter((p) => p.statut === 'retard').length || 0;

  const stats = {
    // Le total = present + retard + absent (TOUS les statuts)
    total: presents_uniquement + retards_count + absents_count,
    // Un retard = présent, donc presents = present + retard
    presents: presents_uniquement + retards_count,
    absents: absents_count,
    retards: retards_count,
  };

  const tauxPresence =
    stats.total > 0 ? Math.round((stats.presents / stats.total) * 100) : 0;

  // Calculer l'âge
  const getAge = (dateNaissance: string) => {
    const today = new Date();
    const birth = new Date(dateNaissance);
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return age;
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  };

  // Badge formule
  const getFormuleBadge = (formule: string) => {
    const colors: Record<string, string> = {
      'Coran Homme': 'bg-blue-100 text-blue-800',
      'Coran Femme': 'bg-pink-100 text-pink-800',
      'Coran Enfant': 'bg-green-100 text-green-800',
      'Arabe': 'bg-orange-100 text-orange-800',
    };

    return colors[formule] || 'bg-gray-100 text-gray-800';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <BackButton fallbackHref="/prof/eleves" variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Retour
          </BackButton>
          <PhotoLightbox
            src={eleve.photo_url ? getProxiedImageUrl(eleve.photo_url) : ''}
            alt={`${eleve.prenom} ${eleve.nom}`}
            initiales={`${eleve.prenom?.[0] ?? ''}${eleve.nom?.[0] ?? ''}`}
          />
          <div>
            <h1 className="text-3xl font-bold text-foreground">
              {eleve.prenom} {eleve.nom}
            </h1>
            <p className="text-muted-foreground mt-1">
              {getAge(eleve.date_naissance)} ans • {eleve.sexe === 'M' ? 'Garçon' : 'Fille'}
            </p>
          </div>
        </div>
      </div>

      {/* Cartes d'informations */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 1. Identité */}
        <Card>
          <CardHeader>
            <CardTitle>Identité</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <span className="text-sm text-gray-600">Date de naissance:</span>
              <p className="font-medium">{formatDate(eleve.date_naissance)}</p>
            </div>
            {eleve.lieu_naissance && (
              <div>
                <span className="text-sm text-gray-600">Lieu de naissance:</span>
                <p className="font-medium">{eleve.lieu_naissance}</p>
              </div>
            )}
            <div>
              <span className="text-sm text-gray-600">Sexe:</span>
              <p className="font-medium">{eleve.sexe === 'M' ? 'Masculin' : 'Féminin'}</p>
            </div>
          </CardContent>
        </Card>

        {/* 2. Classe et Formule */}
        <Card>
          <CardHeader>
            <CardTitle>Classe et Formule</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <span className="text-sm text-gray-600">Formule:</span>
              <div className="mt-1">
                <Badge className={getFormuleBadge(eleve.formule_inscription)}>
                  {eleve.formule_inscription}
                </Badge>
              </div>
            </div>
            <div>
              <span className="text-sm text-gray-600">Classe:</span>
              <p className="font-medium">{classeEleve.nom}</p>
            </div>
            {eleve.date_inscription && (
              <div>
                <span className="text-sm text-gray-600">Date d'inscription:</span>
                <p className="font-medium">{formatDate(eleve.date_inscription)}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 3. Statistiques Présences */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center justify-between gap-2">
              <span>Statistiques de Présence</span>
              <PeriodeSelector value={periode} />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div className="text-center p-4 bg-gray-50 rounded-lg">
                <div className="text-2xl font-bold text-gray-900">{stats.total}</div>
                <div className="text-sm text-gray-600">Total</div>
              </div>
              <div className="text-center p-4 bg-green-50 rounded-lg">
                <div className="text-2xl font-bold text-green-600">{stats.presents}</div>
                <div className="text-sm text-gray-600">Présents</div>
              </div>
              <div className="text-center p-4 bg-red-50 rounded-lg">
                <div className="text-2xl font-bold text-red-600">{stats.absents}</div>
                <div className="text-sm text-gray-600">Absents</div>
              </div>
              <div className="text-center p-4 bg-orange-50 rounded-lg">
                <div className="text-2xl font-bold text-orange-600">{stats.retards}</div>
                <div className="text-sm text-gray-600">Retards</div>
              </div>
            </div>

            {/* Taux de présence */}
            <div className="bg-blue-50 p-4 rounded-lg">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-blue-900">
                  Taux de présence
                </span>
                <span className="text-2xl font-bold text-blue-600">
                  {tauxPresence}%
                </span>
              </div>
              <div className="mt-2 bg-blue-200 rounded-full h-2">
                <div
                  className="bg-blue-600 rounded-full h-2 transition-all"
                  style={{ width: `${tauxPresence}%` }}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <ProgressionPaliers eleveId={eleveId} modifiable className="md:col-span-2" />

        <div className="md:col-span-2 space-y-6">
          <ResultatsControles eleveId={eleveId} />
          <BilansEleve eleveId={eleveId} />
          <HistoriqueActiviteEleve activites={(await getHistoriqueActiviteEleve(eleveId)).data ?? []} />
        </div>

        {/* 4. Historique */}
        <div className="md:col-span-2">
          <HistoriquePresences presences={presences || []} periodeLabel={periodeLabel} />
        </div>
      </div>

      {/* Note */}
      <Card className="border-blue-200 bg-blue-50">
        <CardContent className="py-4">
          <p className="text-sm text-blue-900">
            ℹ️ <strong>Note:</strong> En tant que professeur, vous avez accès uniquement aux informations
            nécessaires pour le suivi pédagogique. Les informations personnelles du tuteur ne sont pas affichées.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
