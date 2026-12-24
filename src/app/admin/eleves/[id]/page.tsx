import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { BackButton } from '@/components/ui/back-button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getEleveById } from '@/lib/actions/eleves';
import { getTousLesGroupes } from '@/lib/actions/groupes';
import { getTousGroupesParOrganisation, getFicheJumelle } from '@/lib/actions/transfert-filiere';
import { query } from '@/lib/db';
import { DeleteEleveButton } from './delete-eleve-button';
import { EleveEditableFields } from './eleve-editable-fields';
import { EleveClasseSelector } from './eleve-classe-selector';
import { EleveTransfertFiliere } from './eleve-transfert-filiere';
import { EleveDoubleInscription } from './eleve-double-inscription';
import ProgressionPaliers from '@/components/shared/progression-paliers';
import ResultatsControles from '@/components/shared/resultats-controles';
import BilansEleve from '@/components/bilans/bilans-eleve';
import HistoriqueActiviteEleve from '@/components/shared/historique-activite-eleve';
import { getHistoriqueActiviteEleve } from '@/lib/actions/historique-eleve';
import { EleveArchiveButton } from './eleve-archive-button';
import { EleveIdentiteSection } from './eleve-identite-section';
import { EleveInscriptionSection } from './eleve-inscription-section';
import { getProxiedImageUrl } from '@/lib/utils/image';
import { ImageModal } from '@/components/image-modal';
import ComportementSolde from './comportement-solde';
import { NotesAdminSection } from '@/components/admin/NotesAdminSection';
import { ExportPdfButton } from './export-pdf-button';
import HistoriquePresences, { type PresenceHistorique } from './historique-presences';
import { PeriodeSelector, type PeriodeHistorique } from './periode-selector';
import { getAnneeScolaireCourante } from '@/lib/utils/cycle-scolaire-helpers';
import dynamic from 'next/dynamic';

// recharts ne doit pas peser sur le chargement de la fiche eleve
const EvolutionPresenceChart = dynamic(
  () => import('./evolution-presence-chart').then((mod) => ({ default: mod.EvolutionPresenceChart })),
  { loading: () => <div className="h-64 flex items-center justify-center text-muted-foreground">Chargement...</div> }
);
import { TrendingUp, CheckCircle, XCircle, Clock, Calendar, User, Archive, FileText } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { dateLocale } from '@/lib/utils/dates';

export default async function EleveDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ periode?: string }>;
}) {
  const { id } = await params;
  const { periode: periodeParam } = await searchParams;
  const periode: PeriodeHistorique =
    periodeParam === 'annee' || periodeParam === 'tout' ? periodeParam : '30j';
  const result = await getEleveById(id);

  if (!result.success || !result.data) {
    notFound();
  }

  const eleve = result.data;

  // Charger toutes les classes pour le sélecteur
  const classesResult = await getTousLesGroupes({ actif: true });
  const classes = classesResult.success && classesResult.data ? classesResult.data : [];

  // Charger toutes les orgs+groupes pour le transfert de filière
  const orgGroupesResult = await getTousGroupesParOrganisation();
  const orgGroupes = orgGroupesResult.success && orgGroupesResult.data ? orgGroupesResult.data : [];

  const ficheJumelleResult = await getFicheJumelle(eleve.id);
  const ficheJumelle = ficheJumelleResult.success ? ficheJumelleResult.data ?? null : null;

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
    [id, dateDebut]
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

  const getAgeFromBirthDate = (dateStr: string) => {
    const birthDate = new Date(dateStr);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-4">
        {/* Bouton retour - toujours visible en haut */}
        <BackButton fallbackHref="/admin/eleves" variant="ghost" size="sm">
          ← Retour
        </BackButton>

        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          {/* Photo + Infos élève */}
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
            {/* Photo élève */}
            {eleve.photo_url ? (
              <ImageModal
                src={getProxiedImageUrl(eleve.photo_url)}
                alt={`Photo de ${eleve.prenom} ${eleve.nom}`}
              >
                <div className="relative h-20 w-20 sm:h-24 sm:w-24 overflow-hidden rounded-full border-2 border-gray-200 hover:border-blue-500 transition-colors flex-shrink-0">
                  <Image
                    src={getProxiedImageUrl(eleve.photo_url)}
                    alt={`Photo de ${eleve.prenom} ${eleve.nom}`}
                    fill
                    className="object-cover"
                  />
                </div>
              </ImageModal>
            ) : (
              <div className="relative h-20 w-20 sm:h-24 sm:w-24 overflow-hidden rounded-full border-2 border-gray-200 flex-shrink-0">
                <div className="flex h-full w-full items-center justify-center bg-gray-100">
                  <User className="h-10 w-10 sm:h-12 sm:w-12 text-gray-400" />
                </div>
              </div>
            )}

            <div className="space-y-1 text-center sm:text-left">
              <div className="flex flex-col sm:flex-row items-center gap-2">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight break-words">
                  {eleve.prenom} {eleve.nom}
                </h2>
                {eleve.besoin_prise_en_charge && (
                  <Badge variant="outline" className="border-red-300 bg-red-50 text-red-700">
                    Non pris en charge
                  </Badge>
                )}
              </div>
              <p className="text-muted-foreground">
                {getAgeFromBirthDate(eleve.date_naissance)} ans • {eleve.sexe === 'M' ? 'Garçon' : 'Fille'}
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 sm:gap-3">
            {/* Assurance élève */}
            {eleve.assurance_url ? (
              <a
                href={eleve.assurance_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center gap-1 p-2 sm:p-3 rounded-lg border-2 border-green-200 bg-green-50 hover:border-green-400 transition-colors"
              >
                <FileText className="h-6 w-6 sm:h-8 sm:w-8 text-green-600" />
                <span className="text-xs font-medium text-green-900">Assurance</span>
              </a>
            ) : (
              <div className="flex flex-col items-center gap-1 p-2 sm:p-3 rounded-lg border-2 border-gray-200 bg-gray-50">
                <FileText className="h-6 w-6 sm:h-8 sm:w-8 text-gray-400" />
                <span className="text-xs text-gray-500">Pas d'assurance</span>
              </div>
            )}

            <ExportPdfButton
              eleveId={eleve.id}
              eleve={eleve}
              presenceStats={{
                total: stats.total,
                presents: stats.presents,
                absents: stats.absents,
                retards: stats.retards,
                tauxPresence,
              }}
            />
            <DeleteEleveButton eleveId={eleve.id} eleveNom={`${eleve.prenom} ${eleve.nom}`} />
          </div>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Identité - Éditable */}
        <EleveIdentiteSection eleve={eleve} />

        {/* Inscription - Éditable */}
        <EleveInscriptionSection eleve={eleve} />

        {/* Sélecteur de classe (modification inline) */}
        <EleveClasseSelector
          eleveId={eleve.id}
          classeIdActuel={eleve.classe_id}
          nomClasseActuel={(eleve as any).classe?.nom || null}
          classes={classes}
        />

        {/* Transfert de filière */}
        <EleveTransfertFiliere
          eleveId={eleve.id}
          organisationActuelleId={eleve.organisation_id ?? null}
          formuleActuelle={eleve.formule_inscription ?? null}
          classeActuelleId={eleve.classe_id ?? null}
          orgGroupes={orgGroupes}
        />

        {/* Double inscription (autre filière) */}
        <EleveDoubleInscription
          eleveId={eleve.id}
          organisationActuelleId={eleve.organisation_id ?? null}
          orgGroupes={orgGroupes}
          ficheJumelle={ficheJumelle}
        />

        {/* Champs éditables inline */}
        <EleveEditableFields eleve={eleve} />
      </div>

      {/* Bouton d'archivage manuel */}
      <EleveArchiveButton
        eleveId={eleve.id}
        eleveNom={`${eleve.prenom} ${eleve.nom}`}
        actif={eleve.actif ?? true}
      />

      <ProgressionPaliers eleveId={eleve.id} modifiable />

      <ResultatsControles eleveId={eleve.id} />

      <BilansEleve eleveId={eleve.id} />

      <HistoriqueActiviteEleve activites={(await getHistoriqueActiviteEleve(eleve.id)).data ?? []} />

      {/* Statistiques de présence */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Statistiques de Présence
              </CardTitle>
              <CardDescription>Statistiques : {periodeLabel.toLowerCase()}</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <PeriodeSelector value={periode} />
              <Badge variant="secondary">{stats.total} cours</Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {/* Cartes statistiques */}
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

      {/* Graphique évolution 6 mois */}
      <EvolutionPresenceChart eleveId={id} />

      {/* Historique des présences */}
      <HistoriquePresences presences={presences || []} periodeLabel={periodeLabel} />

      {/* Points de comportement */}
      <ComportementSolde eleveId={id} />

      {/* Notes privées admin */}
      <NotesAdminSection eleveId={id} />

      {/* Section Archivage */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Archive className="h-5 w-5" />
            Archivage
          </CardTitle>
          <CardDescription>
            Consultez les données archivées des années précédentes
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Cet élève possède des données archivées des années scolaires précédentes.
              Vous pouvez consulter l'historique complet de ses présences, récitations,
              et comportement année par année.
            </p>
            <Link href={`/admin/archives?eleve=${id}`}>
              <Button variant="outline" className="w-full">
                <Archive className="mr-2 h-4 w-4" />
                Voir toutes les archives de cet élève
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
