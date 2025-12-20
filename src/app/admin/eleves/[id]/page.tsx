import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getEleveById } from '@/lib/actions/eleves';
import { getTousLesGroupes } from '@/lib/actions/groupes';
import { createClient } from '@/lib/supabase/server';
import { EditEleveButton } from './edit-eleve-button';
import { DeleteEleveButton } from './delete-eleve-button';
import { EleveEditableFields } from './eleve-editable-fields';
import { EleveClasseSelector } from './eleve-classe-selector';
import { EleveStatutToggle } from './eleve-statut-toggle';
import { EleveArchiveButton } from './eleve-archive-button';
import { getProxiedImageUrl } from '@/lib/utils/image';
import { ImageModal } from '@/components/image-modal';
import { ElevePriseEnChargeToggle } from './eleve-prise-en-charge-toggle';
import { EleveAutorisationSortieToggle } from './eleve-autorisation-sortie-toggle';
import ComportementSolde from './comportement-solde';
import { NotesAdminSection } from '@/components/admin/NotesAdminSection';
import { ExportPdfButton } from './export-pdf-button';
import { TrendingUp, CheckCircle, XCircle, Clock, Calendar, User, Archive, FileText } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

export default async function EleveDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await getEleveById(id);

  if (!result.success || !result.data) {
    notFound();
  }

  const eleve = result.data;

  // Charger toutes les classes pour le sélecteur
  const classesResult = await getTousLesGroupes({ actif: true });
  const classes = classesResult.success && classesResult.data ? classesResult.data : [];

  // Récupérer les statistiques de présence (30 derniers jours)
  const supabase = await createClient();
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const { data: presencesData } = await supabase
    .from('presences')
    .select('*')
    .eq('eleve_id', id)
    .gte('date', thirtyDaysAgo.toISOString().split('T')[0])
    .order('date', { ascending: false });

  const presences = presencesData as Array<{ statut: string; [key: string]: any }> | null;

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
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          {/* Photo élève */}
          {eleve.photo_url ? (
            <ImageModal
              src={getProxiedImageUrl(eleve.photo_url)}
              alt={`Photo de ${eleve.prenom} ${eleve.nom}`}
            >
              <div className="relative h-24 w-24 overflow-hidden rounded-full border-2 border-gray-200 hover:border-blue-500 transition-colors">
                <Image
                  src={getProxiedImageUrl(eleve.photo_url)}
                  alt={`Photo de ${eleve.prenom} ${eleve.nom}`}
                  fill
                  className="object-cover"
                />
              </div>
            </ImageModal>
          ) : (
            <div className="relative h-24 w-24 overflow-hidden rounded-full border-2 border-gray-200">
              <div className="flex h-full w-full items-center justify-center bg-gray-100">
                <User className="h-12 w-12 text-gray-400" />
              </div>
            </div>
          )}

          <div className="space-y-1">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="sm" asChild>
                <Link href="/admin/eleves">← Retour</Link>
              </Button>
              <h2 className="text-3xl font-bold tracking-tight">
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
        <div className="flex items-center gap-4">
          {/* Assurance élève */}
          {eleve.assurance_url ? (
            <a
              href={eleve.assurance_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center gap-2 p-3 rounded-lg border-2 border-green-200 bg-green-50 hover:border-green-400 transition-colors"
            >
              <FileText className="h-8 w-8 text-green-600" />
              <span className="text-xs font-medium text-green-900">Assurance</span>
            </a>
          ) : (
            <div className="flex flex-col items-center gap-2 p-3 rounded-lg border-2 border-gray-200 bg-gray-50">
              <FileText className="h-8 w-8 text-gray-400" />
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
          <EditEleveButton eleve={eleve} />
          <DeleteEleveButton eleveId={eleve.id} eleveNom={`${eleve.prenom} ${eleve.nom}`} />
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Identité */}
        <Card>
          <CardHeader>
            <CardTitle>Identité</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="text-sm font-medium text-muted-foreground">Date de naissance</div>
              <div className="text-base">{formatDate(eleve.date_naissance)}</div>
            </div>

            {eleve.lieu_naissance && (
              <div>
                <div className="text-sm font-medium text-muted-foreground">Lieu de naissance</div>
                <div className="text-base">{eleve.lieu_naissance}</div>
              </div>
            )}

            <div>
              <div className="text-sm font-medium text-muted-foreground">Sexe</div>
              <div className="text-base">{eleve.sexe === 'M' ? 'Masculin' : 'Féminin'}</div>
            </div>
          </CardContent>
        </Card>

        {/* Inscription */}
        <Card>
          <CardHeader>
            <CardTitle>Inscription</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="text-sm font-medium text-muted-foreground">Formule</div>
              <div className="mt-1">
                <Badge>{eleve.formule_inscription}</Badge>
              </div>
            </div>

            {eleve.date_inscription && (
              <div>
                <div className="text-sm font-medium text-muted-foreground">Date d'inscription</div>
                <div className="text-base">{formatDate(eleve.date_inscription)}</div>
              </div>
            )}

            <div>
              <div className="text-sm font-medium text-muted-foreground mb-2">Statut</div>
              <div className="flex items-center gap-3">
                <Badge variant={eleve.actif ? 'default' : 'secondary'}>
                  {eleve.actif ? 'Actif' : 'Inactif'}
                </Badge>
                <EleveStatutToggle eleveId={eleve.id} actifInitial={eleve.actif ?? false} />
              </div>
            </div>

            <div className="border-t pt-4 space-y-3">
              <ElevePriseEnChargeToggle
                eleveId={eleve.id}
                besoinPriseEnCharge={eleve.besoin_prise_en_charge || false}
                eleveNom={`${eleve.prenom} ${eleve.nom}`}
              />

              <EleveAutorisationSortieToggle
                eleveId={eleve.id}
                autorisationSortie={eleve.autorisation_sortie || false}
              />
            </div>
          </CardContent>
        </Card>

        {/* Sélecteur de classe (modification inline) */}
        <EleveClasseSelector
          eleveId={eleve.id}
          classeIdActuel={eleve.classe_id}
          nomClasseActuel={(eleve as any).classe?.nom || null}
          classes={classes}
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

      {/* Historique des présences */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Historique des Présences
          </CardTitle>
          <CardDescription>30 derniers jours</CardDescription>
        </CardHeader>
        <CardContent>
          {!presences || presences.length === 0 ? (
            <p className="text-gray-500 text-center py-8">
              Aucune présence enregistrée
            </p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {presences.map((presence) => (
                <div
                  key={presence.id}
                  className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50"
                >
                  <div className="flex items-center gap-3">
                    {presence.statut === 'present' && (
                      <CheckCircle className="h-5 w-5 text-green-600" />
                    )}
                    {presence.statut === 'absent' && (
                      <XCircle className="h-5 w-5 text-red-600" />
                    )}
                    {presence.statut === 'retard' && (
                      <Clock className="h-5 w-5 text-orange-600" />
                    )}
                    <div>
                      <div className="font-medium">
                        {format(new Date(presence.date), 'EEEE dd MMMM yyyy', { locale: fr })}
                      </div>
                      {presence.justifie && presence.motif_justification && (
                        <div className="text-xs text-gray-600">
                          Justifié: {presence.motif_justification}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        presence.statut === 'present'
                          ? 'default'
                          : presence.statut === 'absent'
                          ? 'destructive'
                          : 'secondary'
                      }
                    >
                      {presence.statut === 'present'
                        ? 'Présent'
                        : presence.statut === 'absent'
                        ? 'Absent'
                        : 'Retard'}
                    </Badge>
                    {presence.statut === 'retard' && presence.duree_retard && (
                      <Badge variant="outline" className="text-xs bg-orange-50 text-orange-700 border-orange-200">
                        {presence.duree_retard} min
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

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
