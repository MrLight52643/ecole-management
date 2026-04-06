import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { query, queryOne } from '@/lib/db';
import { requireOperateur } from '@/lib/auth/actions';
import { EleveEditableFields } from '@/app/admin/eleves/[id]/eleve-editable-fields';
import { EleveClasseSelector } from '@/app/admin/eleves/[id]/eleve-classe-selector';
import { EleveArchiveButton } from '@/app/admin/eleves/[id]/eleve-archive-button';
import { EleveIdentiteSection } from '@/app/admin/eleves/[id]/eleve-identite-section';
import { EleveInscriptionSection } from '@/app/admin/eleves/[id]/eleve-inscription-section';
import { getProxiedImageUrl } from '@/lib/utils/image';
import { ImageModal } from '@/components/image-modal';
import ComportementSolde from '@/app/admin/eleves/[id]/comportement-solde';
import { NotesAdminSection } from '@/components/admin/NotesAdminSection';
import { ExportPdfButton } from '@/app/admin/eleves/[id]/export-pdf-button';
import HistoriquePresences from '@/app/admin/eleves/[id]/historique-presences';
import { EvolutionPresenceChart } from '@/app/admin/eleves/[id]/evolution-presence-chart';
import { DeleteEleveButtonOp } from './delete-eleve-button-op';
import { TrendingUp, Archive, FileText, User } from 'lucide-react';

export default async function OperateurEleveDetailPage({
  params,
}: {
  params: Promise<{ token: string; id: string }>;
}) {
  const { token, id } = await params;

  if (token !== process.env.OPERATOR_ROUTE_SECRET) notFound();

  const user = await requireOperateur();
  if (!user) notFound();

  // Requêtes directes sans filtre organisation (opérateur = accès total)
  const eleve = await queryOne<any>(
    `SELECT e.*,
            CASE WHEN c.id IS NOT NULL
                 THEN json_build_object('id', c.id, 'nom', c.nom, 'niveau', c.niveau)
                 ELSE NULL
            END as classe
     FROM eleves e
     LEFT JOIN classes c ON c.id = e.classe_id
     WHERE e.id = $1`,
    [id]
  );

  if (!eleve) notFound();

  const classes = await query<any>(
    `SELECT id, nom, niveau, capacite_max,
            (SELECT COUNT(*) FROM eleves WHERE classe_id = classes.id AND actif = true) as nb_eleves
     FROM classes WHERE actif = true ORDER BY nom`
  ) || [];

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const presences = await query<{
    id: string;
    statut: string;
    date: string;
    justifie?: boolean;
    motif_justification?: string;
    duree_retard?: number;
  }>(
    `SELECT id, statut, date, justifie, motif_justification, duree_retard
     FROM presences
     WHERE eleve_id = $1 AND date >= $2
     ORDER BY date DESC`,
    [id, thirtyDaysAgo.toISOString().split('T')[0]]
  );

  const presents_uniquement = presences?.filter((p) => p.statut === 'present').length || 0;
  const absents_count = presences?.filter((p) => p.statut === 'absent').length || 0;
  const retards_count = presences?.filter((p) => p.statut === 'retard').length || 0;

  const stats = {
    total: presents_uniquement + retards_count + absents_count,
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

  const backUrl = `/op/${token}/donnees`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href={backUrl}>← Retour</Link>
        </Button>

        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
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

          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 sm:gap-3">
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
                <span className="text-xs text-gray-500">Pas d&apos;assurance</span>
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
            <DeleteEleveButtonOp eleveId={eleve.id} eleveNom={`${eleve.prenom} ${eleve.nom}`} redirectUrl={backUrl} />
          </div>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <EleveIdentiteSection eleve={eleve} />
        <EleveInscriptionSection eleve={eleve} />
        <EleveClasseSelector
          eleveId={eleve.id}
          classeIdActuel={eleve.classe_id}
          nomClasseActuel={(eleve as any).classe?.nom || null}
          classes={classes}
        />
        <EleveEditableFields eleve={eleve} />
      </div>

      <EleveArchiveButton
        eleveId={eleve.id}
        eleveNom={`${eleve.prenom} ${eleve.nom}`}
        actif={eleve.actif ?? true}
      />

      {/* Statistiques de présence */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Statistiques de Présence
              </CardTitle>
              <CardDescription>Statistiques des 30 derniers jours</CardDescription>
            </div>
            <Badge variant="secondary">{stats.total} cours</Badge>
          </div>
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

          <div className="bg-blue-50 p-4 rounded-lg">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-blue-900">Taux de présence</span>
              <span className="text-2xl font-bold text-blue-600">{tauxPresence}%</span>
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

      <EvolutionPresenceChart eleveId={id} />
      <HistoriquePresences presences={presences || []} />
      <ComportementSolde eleveId={id} />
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
              Vous pouvez consulter l&apos;historique complet de ses présences, récitations,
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
