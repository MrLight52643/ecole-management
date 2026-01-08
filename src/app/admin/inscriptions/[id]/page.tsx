import { notFound } from 'next/navigation';
import { getInscriptionById } from '@/lib/actions/inscriptions';
import { WhatsAppButton } from '@/components/ui/whatsapp-button';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, MessageCircle } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { InscriptionActions } from '../inscription-actions';
import { getProxiedImageUrl } from '@/lib/utils/image';
import { InscriptionClasseSelector } from './inscription-classe-selector';
import { getClasses } from '@/lib/actions/eleves';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';

const STATUT_COLORS = {
  en_attente: 'bg-orange-100 text-orange-800 border-orange-300',
  contacte: 'bg-blue-100 text-blue-800 border-blue-300',
  rdv_fixe: 'bg-purple-100 text-purple-800 border-purple-300',
  valide: 'bg-green-100 text-green-800 border-green-300',
  refuse: 'bg-red-100 text-red-800 border-red-300',
};

const STATUT_LABELS = {
  en_attente: 'En attente',
  contacte: 'Contactée',
  rdv_fixe: 'RDV fixé',
  valide: 'Validée',
  refuse: 'Refusée',
};

const FORMULE_COLORS = {
  'Coran Homme': 'bg-blue-100 text-blue-800',
  'Coran Femme': 'bg-pink-100 text-pink-800',
  'Coran Enfant': 'bg-green-100 text-green-800',
  'Arabe': 'bg-orange-100 text-orange-800',
};

export default async function InscriptionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await getInscriptionById(id);

  if (!result.success || !result.data) {
    notFound();
  }

  const inscription = result.data;

  // Récupérer les classes disponibles pour l'assignation
  const orgId = await getCurrentUserOrganisationId();
  const classesResult = await getClasses();
  const classes = classesResult.success ? classesResult.data || [] : [];

  // Récupérer le nom de la classe actuelle si assignée
  let nomClasseActuel: string | null = null;
  if (inscription.classe_id) {
    const classeActuel = classes.find(c => c.id === inscription.classe_id);
    nomClasseActuel = classeActuel ? classeActuel.nom : null;
  }

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  };

  const formatDateTime = (dateStr: string | null) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleString('fr-FR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/admin/inscriptions">
            <Button variant="outline" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Retour
            </Button>
          </Link>
          {inscription.photo_url && (
            <div className="relative h-24 w-24 overflow-hidden rounded-full border-2 border-gray-200">
              <Image
                src={getProxiedImageUrl(inscription.photo_url)}
                alt={`Photo de ${inscription.prenom} ${inscription.nom}`}
                fill
                className="object-cover"
              />
            </div>
          )}
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              {inscription.prenom} {inscription.nom}
            </h1>
            <div className="mt-2 flex items-center gap-2">
              <Badge
                variant="outline"
                className={
                  STATUT_COLORS[inscription.statut as keyof typeof STATUT_COLORS]
                }
              >
                {STATUT_LABELS[inscription.statut as keyof typeof STATUT_LABELS]}
              </Badge>
              <Badge
                variant="outline"
                className={
                  FORMULE_COLORS[
                    inscription.formule_inscription as keyof typeof FORMULE_COLORS
                  ]
                }
              >
                {inscription.formule_inscription}
              </Badge>
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <WhatsAppButton
            phoneNumber={inscription.telephone_tuteur}
            message={`السلام عليكم ورحمة الله وبركاته ${inscription.prenom_tuteur} ${inscription.nom_tuteur},\n\nNous avons bien reçu votre demande d'inscription pour ${inscription.prenom} ${inscription.nom}.\n\nNous vous contactons pour discuter de cette inscription.\n\nCordialement,\nMosquée Omar`}
            variant="outline"
            showText={true}
          />
          <InscriptionActions inscription={inscription} />
        </div>
      </div>

      {/* Informations */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Identité de l'élève */}
        <Card>
          <CardHeader>
            <CardTitle>Identité de l&apos;élève</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <dt className="text-sm font-medium text-gray-500">Nom complet</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {inscription.prenom} {inscription.nom}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Date de naissance</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {formatDate(inscription.date_naissance)}
              </dd>
            </div>
            {inscription.lieu_naissance && (
              <div>
                <dt className="text-sm font-medium text-gray-500">Lieu de naissance</dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {inscription.lieu_naissance}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-sm font-medium text-gray-500">Sexe</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {inscription.sexe === 'M' ? 'Masculin' : 'Féminin'}
              </dd>
            </div>
          </CardContent>
        </Card>

        {/* Tuteur légal */}
        <Card>
          <CardHeader>
            <CardTitle>Tuteur légal</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <dt className="text-sm font-medium text-gray-500">Nom complet</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {inscription.prenom_tuteur} {inscription.nom_tuteur}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Téléphone principal (Papa)</dt>
              <dd className="mt-1 flex items-center gap-2">
                <span className="font-mono text-sm text-gray-900">{inscription.telephone_tuteur}</span>
                <WhatsAppButton
                  phoneNumber={inscription.telephone_tuteur}
                  message={`السلام عليكم ورحمة الله وبركاته ${inscription.prenom_tuteur} ${inscription.nom_tuteur},\n\nNous vous contactons concernant ${inscription.prenom} ${inscription.nom}.\n\nCordialement,\nMosquée Omar`}
                  variant="outline"
                  size="sm"
                  showText={true}
                />
              </dd>
            </div>
            {inscription.telephone_tuteur_2 && (
              <div>
                <dt className="text-sm font-medium text-gray-500">
                  Téléphone secondaire (Papa)
                </dt>
                <dd className="mt-1 flex items-center gap-2">
                  <span className="font-mono text-sm text-gray-900">{inscription.telephone_tuteur_2}</span>
                  <WhatsAppButton
                    phoneNumber={inscription.telephone_tuteur_2}
                    message={`السلام عليكم ورحمة الله وبركاته ${inscription.prenom_tuteur} ${inscription.nom_tuteur},\n\nNous vous contactons concernant ${inscription.prenom} ${inscription.nom}.\n\nCordialement,\nMosquée Omar`}
                    variant="outline"
                    size="sm"
                    showText={true}
                  />
                </dd>
              </div>
            )}
            {inscription.telephone_maman && (
              <div>
                <dt className="text-sm font-medium text-gray-500">
                  Téléphone maman
                </dt>
                <dd className="mt-1 flex items-center gap-2">
                  <span className="font-mono text-sm text-gray-900">{inscription.telephone_maman}</span>
                  <WhatsAppButton
                    phoneNumber={inscription.telephone_maman}
                    message={`السلام عليكم ورحمة الله وبركاته ${inscription.prenom_tuteur} ${inscription.nom_tuteur},\n\nNous vous contactons concernant ${inscription.prenom} ${inscription.nom}.\n\nCordialement,\nMosquée Omar`}
                    variant="outline"
                    size="sm"
                    showText={true}
                  />
                </dd>
              </div>
            )}
            {inscription.email_tuteur && (
              <div>
                <dt className="text-sm font-medium text-gray-500">Email</dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {inscription.email_tuteur}
                </dd>
              </div>
            )}

            {/* Préférences WhatsApp */}
            <div className="pt-3 border-t">
              <dt className="text-sm font-medium text-gray-500 mb-2">Numéros WhatsApp</dt>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div
                    className={`h-3 w-3 rounded-full ${
                      inscription.whatsapp_pere ? 'bg-green-500' : 'bg-gray-300'
                    }`}
                  />
                  <span className="text-sm text-gray-700">Inclure numéro père</span>
                </div>
                <div className="flex items-center gap-2">
                  <div
                    className={`h-3 w-3 rounded-full ${
                      inscription.whatsapp_maman ? 'bg-green-500' : 'bg-gray-300'
                    }`}
                  />
                  <span className="text-sm text-gray-700">Inclure numéro mère</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Adresse */}
        <Card>
          <CardHeader>
            <CardTitle>Adresse</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <dt className="text-sm font-medium text-gray-500">Adresse complète</dt>
              <dd className="mt-1 text-sm text-gray-900">{inscription.adresse}</dd>
            </div>
            {(inscription.code_postal || inscription.ville) && (
              <div>
                <dt className="text-sm font-medium text-gray-500">
                  Code postal et ville
                </dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {inscription.code_postal} {inscription.ville}
                </dd>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Situation familiale */}
        <Card>
          <CardHeader>
            <CardTitle>Situation familiale</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {inscription.situation_parents && (
              <div>
                <dt className="text-sm font-medium text-gray-500">
                  Situation des parents
                </dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {inscription.situation_parents}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-sm font-medium text-gray-500">
                Nombre de frères et sœurs
              </dt>
              <dd className="mt-1 text-sm text-gray-900">
                {inscription.nombre_freres_soeurs}
              </dd>
            </div>
          </CardContent>
        </Card>

        {/* Informations spécifiques */}
        <Card>
          <CardHeader>
            <CardTitle>Informations spécifiques</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <dt className="text-sm font-medium text-gray-500">
                Handicap ou besoins spéciaux
              </dt>
              <dd className="mt-1 text-sm text-gray-900">
                {inscription.handicap || 'Aucun'}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Allergies</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {inscription.allergies || 'Aucune'}
              </dd>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div
                  className={`h-3 w-3 rounded-full ${
                    inscription.autorisation_sortie ? 'bg-green-500' : 'bg-gray-300'
                  }`}
                />
                <span className="text-sm text-gray-700">Autorisation de sortie</span>
              </div>
              <div className="flex items-center gap-2">
                <div
                  className={`h-3 w-3 rounded-full ${
                    inscription.autorisation_photo ? 'bg-green-500' : 'bg-gray-300'
                  }`}
                />
                <span className="text-sm text-gray-700">Autorisation de photos</span>
              </div>
              <div className="flex items-center gap-2">
                <div
                  className={`h-3 w-3 rounded-full ${
                    inscription.accepte_prise_en_charge ? 'bg-blue-500' : 'bg-gray-300'
                  }`}
                />
                <span className="text-sm text-gray-700">Accepte de prendre en charge un élève</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Documents */}
        <Card>
          <CardHeader>
            <CardTitle>Documents</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Photo */}
            {inscription.photo_url ? (
              <div>
                <dt className="text-sm font-medium text-gray-500 mb-2">Photo d&apos;identité</dt>
                <div className="flex items-center gap-3">
                  <div className="relative h-32 w-32 overflow-hidden rounded-lg border-2 border-gray-200">
                    <Image
                      src={getProxiedImageUrl(inscription.photo_url)}
                      alt={`Photo de ${inscription.prenom} ${inscription.nom}`}
                      fill
                      className="object-cover"
                    />
                  </div>
                  <a
                    href={getProxiedImageUrl(inscription.photo_url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-blue-600 hover:text-blue-800 underline"
                  >
                    Ouvrir en grand
                  </a>
                </div>
              </div>
            ) : (
              <div>
                <dt className="text-sm font-medium text-gray-500">Photo d&apos;identité</dt>
                <dd className="mt-1 text-sm text-gray-400">Aucune photo fournie</dd>
              </div>
            )}

            {/* Assurance */}
            {inscription.assurance_url ? (
              <div>
                <dt className="text-sm font-medium text-gray-500 mb-2">Attestation d&apos;assurance</dt>
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-gray-100 rounded-lg">
                    <svg className="h-8 w-8 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <div className="flex flex-col gap-1">
                    <a
                      href={getProxiedImageUrl(inscription.assurance_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-blue-600 hover:text-blue-800 underline font-medium"
                    >
                      Télécharger l&apos;assurance
                    </a>
                    <span className="text-xs text-gray-500">PDF ou image</span>
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <dt className="text-sm font-medium text-gray-500">Attestation d&apos;assurance</dt>
                <dd className="mt-1 text-sm text-gray-400">Aucune assurance fournie</dd>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Assignation de classe */}
        <InscriptionClasseSelector
          inscriptionId={inscription.id}
          classeIdActuel={inscription.classe_id}
          nomClasseActuel={nomClasseActuel}
          classes={classes}
          inscriptionStatut={inscription.statut || 'en_attente'}
        />

        {/* Suivi de l'inscription */}
        <Card>
          <CardHeader>
            <CardTitle>Suivi de l&apos;inscription</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <dt className="text-sm font-medium text-gray-500">Date de demande</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {formatDate(inscription.created_at)}
              </dd>
            </div>
            {inscription.date_rdv && (
              <div>
                <dt className="text-sm font-medium text-gray-500">Date du RDV</dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {formatDateTime(inscription.date_rdv)}
                </dd>
              </div>
            )}
            {inscription.notes_admin && (
              <div>
                <dt className="text-sm font-medium text-gray-500">Notes admin</dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {inscription.notes_admin}
                </dd>
              </div>
            )}
            {inscription.raison_refus && (
              <div>
                <dt className="text-sm font-medium text-gray-500">Raison du refus</dt>
                <dd className="mt-1 text-sm text-red-600">
                  {inscription.raison_refus}
                </dd>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
