import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getEleveById } from '@/lib/actions/eleves';
import { EditEleveButton } from './edit-eleve-button';
import { DeleteEleveButton } from './delete-eleve-button';

export default async function EleveDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await getEleveById(id);

  if (!result.success || !result.data) {
    notFound();
  }

  const eleve = result.data;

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
        <div className="space-y-1">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/admin/eleves">← Retour</Link>
            </Button>
            <h2 className="text-3xl font-bold tracking-tight">
              {eleve.prenom} {eleve.nom}
            </h2>
          </div>
          <p className="text-muted-foreground">
            {getAgeFromBirthDate(eleve.date_naissance)} ans • {eleve.sexe === 'M' ? 'Garçon' : 'Fille'}
          </p>
        </div>
        <div className="flex items-center gap-2">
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

            <div>
              <div className="text-sm font-medium text-muted-foreground">Classe</div>
              <div className="text-base">
                {(eleve as any).classe?.nom || (
                  <span className="text-muted-foreground">Non affecté</span>
                )}
              </div>
            </div>

            {eleve.date_inscription && (
              <div>
                <div className="text-sm font-medium text-muted-foreground">Date d'inscription</div>
                <div className="text-base">{formatDate(eleve.date_inscription)}</div>
              </div>
            )}

            <div>
              <div className="text-sm font-medium text-muted-foreground">Statut</div>
              <div className="mt-1">
                <Badge variant={eleve.actif ? 'default' : 'secondary'}>
                  {eleve.actif ? 'Actif' : 'Inactif'}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tuteur */}
        <Card>
          <CardHeader>
            <CardTitle>Tuteur Légal</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="text-sm font-medium text-muted-foreground">Nom complet</div>
              <div className="text-base font-semibold">
                {eleve.prenom_tuteur} {eleve.nom_tuteur}
              </div>
            </div>

            <div>
              <div className="text-sm font-medium text-muted-foreground">Téléphone principal</div>
              <div className="text-base font-mono">{eleve.telephone_tuteur}</div>
            </div>

            {eleve.telephone_tuteur_2 && (
              <div>
                <div className="text-sm font-medium text-muted-foreground">Téléphone secondaire</div>
                <div className="text-base font-mono">{eleve.telephone_tuteur_2}</div>
              </div>
            )}

            {eleve.email_tuteur && (
              <div>
                <div className="text-sm font-medium text-muted-foreground">Email</div>
                <div className="text-base">{eleve.email_tuteur}</div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Adresse */}
        <Card>
          <CardHeader>
            <CardTitle>Adresse</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="text-sm font-medium text-muted-foreground">Adresse complète</div>
              <div className="text-base">{eleve.adresse}</div>
            </div>

            {(eleve.code_postal || eleve.ville) && (
              <div>
                <div className="text-sm font-medium text-muted-foreground">Ville</div>
                <div className="text-base">
                  {eleve.code_postal && `${eleve.code_postal} `}
                  {eleve.ville}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Situation Familiale */}
        <Card>
          <CardHeader>
            <CardTitle>Situation Familiale</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {eleve.situation_parents && (
              <div>
                <div className="text-sm font-medium text-muted-foreground">Situation des parents</div>
                <div className="text-base">{eleve.situation_parents}</div>
              </div>
            )}

            <div>
              <div className="text-sm font-medium text-muted-foreground">Frères et sœurs</div>
              <div className="text-base">
                {eleve.nombre_freres_soeurs || 0} frère{(eleve.nombre_freres_soeurs || 0) > 1 ? 's' : ''}/sœur{(eleve.nombre_freres_soeurs || 0) > 1 ? 's' : ''}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Informations Spécifiques */}
        <Card>
          <CardHeader>
            <CardTitle>Informations Spécifiques</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="text-sm font-medium text-muted-foreground">Handicap / Besoins spéciaux</div>
              <div className="text-base">{eleve.handicap || 'Aucun'}</div>
            </div>

            <div>
              <div className="text-sm font-medium text-muted-foreground">Allergies</div>
              <div className="text-base">{eleve.allergies || 'Aucune'}</div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${eleve.autorisation_sortie ? 'bg-green-500' : 'bg-gray-300'}`} />
                <span className="text-sm">Autorisation de sortie seul(e)</span>
              </div>

              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${eleve.autorisation_photo ? 'bg-green-500' : 'bg-gray-300'}`} />
                <span className="text-sm">Autorisation de prise de photos</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
