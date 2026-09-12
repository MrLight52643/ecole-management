'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { UserPlus, Link as LinkIcon, Warning, X } from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { lierFratrieParEmailTuteur, addFratrieToParent } from '@/lib/actions/parents-admin';

type EleveOrphelin = {
  id: string;
  nom: string;
  prenom: string;
  email_tuteur: string | null;
  nom_tuteur: string | null;
  prenom_tuteur: string | null;
  telephone_tuteur: string | null;
  classe_nom: string | null;
  cle_fratrie: string;
};

type ParentCompte = {
  id: string;
  email: string;
  nombre_enfants: number;
};

export interface ComptesOrphelinsPanelProps {
  eleves: EleveOrphelin[];
  parents: ParentCompte[];
}

type Fratrie = {
  cle: string;
  enfants: EleveOrphelin[];
  nomTuteur: string;
  prenomTuteur: string;
  telephoneTuteur: string;
  emailTuteur: string;
};

type ModeOuvert = { cle: string; mode: 'email' | 'lien' } | null;

function grouperParFratrie(eleves: EleveOrphelin[]): Fratrie[] {
  const groupes = new Map<string, Fratrie>();

  for (const eleve of eleves) {
    const existant = groupes.get(eleve.cle_fratrie);

    if (existant) {
      existant.enfants.push(eleve);
      existant.emailTuteur = existant.emailTuteur || eleve.email_tuteur || '';
      continue;
    }

    groupes.set(eleve.cle_fratrie, {
      cle: eleve.cle_fratrie,
      enfants: [eleve],
      nomTuteur: eleve.nom_tuteur || '',
      prenomTuteur: eleve.prenom_tuteur || '',
      telephoneTuteur: eleve.telephone_tuteur || '',
      emailTuteur: eleve.email_tuteur || '',
    });
  }

  return [...groupes.values()].sort((a, b) => b.enfants.length - a.enfants.length);
}

export function ComptesOrphelinsPanel({ eleves, parents }: ComptesOrphelinsPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [ouvert, setOuvert] = useState<ModeOuvert>(null);
  const [enCours, setEnCours] = useState(false);

  const [email, setEmail] = useState('');
  const [nomTuteur, setNomTuteur] = useState('');
  const [prenomTuteur, setPrenomTuteur] = useState('');

  const [recherche, setRecherche] = useState('');
  const [parentChoisi, setParentChoisi] = useState<string | null>(null);
  const [relation, setRelation] = useState('parent');

  const fratries = grouperParFratrie(eleves);

  const ouvrirEmail = (fratrie: Fratrie) => {
    setOuvert({ cle: fratrie.cle, mode: 'email' });
    setEmail(fratrie.emailTuteur);
    setNomTuteur(fratrie.nomTuteur || fratrie.enfants[0].nom);
    setPrenomTuteur(fratrie.prenomTuteur);
  };

  const ouvrirLien = (fratrie: Fratrie) => {
    setOuvert({ cle: fratrie.cle, mode: 'lien' });
    setRecherche('');
    setParentChoisi(null);
    setRelation('parent');
  };

  const fermer = () => setOuvert(null);

  const handleEmail = async (fratrie: Fratrie) => {
    if (!email.includes('@')) {
      toast.error('Adresse email invalide');
      return;
    }
    if (nomTuteur.trim().length < 2 || prenomTuteur.trim().length < 2) {
      toast.error('Nom et prénom du tuteur requis');
      return;
    }

    setEnCours(true);
    const result = await lierFratrieParEmailTuteur(
      fratrie.enfants.map(e => e.id),
      email,
      nomTuteur,
      prenomTuteur
    );
    setEnCours(false);

    if (!result.success) {
      toast.error(result.error || 'Erreur lors de la création du compte parent');
      return;
    }

    toast.success(result.message || 'Compte parent lié');
    fermer();
    startTransition(() => router.refresh());
  };

  const handleLien = async (fratrie: Fratrie) => {
    if (!parentChoisi) {
      toast.error('Sélectionnez un compte parent');
      return;
    }

    setEnCours(true);
    const result = await addFratrieToParent(parentChoisi, fratrie.enfants.map(e => e.id), relation);
    setEnCours(false);

    if (!result.success) {
      toast.error(result.error || 'Erreur lors de la liaison');
      return;
    }

    toast.success(result.message || 'Fratrie rattachée');
    fermer();
    startTransition(() => router.refresh());
  };

  const parentsFiltres = recherche.trim()
    ? parents.filter(p => p.email.toLowerCase().includes(recherche.toLowerCase().trim()))
    : parents.slice(0, 8);

  if (eleves.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-base font-semibold text-gray-900 mb-1">Comptes orphelins</h2>
        <p className="text-sm text-gray-500">
          Aucun élève orphelin. Tous les élèves actifs sont rattachés à au moins un compte parent.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex items-start gap-3 mb-5">
        <Warning size={20} className="text-orange-500 flex-shrink-0 mt-0.5" weight="fill" />
        <div>
          <h2 className="text-base font-semibold text-gray-900">
            Comptes orphelins ({eleves.length})
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Ces élèves actifs ne sont rattachés à aucun compte parent : leur famille ne peut pas
            consulter les présences ni justifier les absences. Les élèves sont regroupés par fratrie
            (même tuteur) — un seul rattachement suffit pour toute la fratrie.
          </p>
        </div>
      </div>

      <div className="space-y-2">
        {fratries.map(fratrie => {
          const estOuvert = ouvert?.cle === fratrie.cle;
          const tuteur = [fratrie.prenomTuteur, fratrie.nomTuteur].filter(Boolean).join(' ');

          return (
            <div key={fratrie.cle} className="rounded-lg border border-gray-200">
              <div className="flex items-start justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {tuteur || 'Tuteur non renseigné'}
                    </p>
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600 flex-shrink-0">
                      {fratrie.enfants.length} enfant{fratrie.enfants.length > 1 ? 's' : ''}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {fratrie.telephoneTuteur || 'aucun téléphone'}
                    {fratrie.emailTuteur ? ` • ${fratrie.emailTuteur}` : ' • aucun email tuteur'}
                  </p>
                  <ul className="mt-2 space-y-0.5">
                    {fratrie.enfants.map(enfant => (
                      <li key={enfant.id} className="text-xs text-gray-600">
                        {enfant.prenom} {enfant.nom}
                        <span className="text-gray-400"> — {enfant.classe_nom || 'sans classe'}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {estOuvert ? (
                  <Button size="sm" variant="ghost" onClick={fermer} disabled={enCours}>
                    <X size={14} />
                  </Button>
                ) : (
                  <div className="flex gap-2 flex-shrink-0">
                    <Button size="sm" variant="outline" onClick={() => ouvrirLien(fratrie)}>
                      <LinkIcon size={14} className="mr-1.5" />
                      Lier un compte
                    </Button>
                    <Button size="sm" onClick={() => ouvrirEmail(fratrie)}>
                      <UserPlus size={14} className="mr-1.5" />
                      Ajouter un email
                    </Button>
                  </div>
                )}
              </div>

              {estOuvert && ouvert.mode === 'email' && (
                <div className="border-t border-gray-200 px-4 py-4 space-y-3 bg-gray-50">
                  <p className="text-xs text-gray-600">
                    Un seul compte parent sera créé pour les {fratrie.enfants.length} enfant(s) de
                    cette fratrie, et ses identifiants envoyés par email. Si un compte existe déjà
                    avec cette adresse, il est simplement lié et conserve son mot de passe.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label htmlFor={`prenom-${fratrie.cle}`}>Prénom du tuteur</Label>
                      <Input
                        id={`prenom-${fratrie.cle}`}
                        value={prenomTuteur}
                        onChange={e => setPrenomTuteur(e.target.value)}
                        disabled={enCours}
                      />
                    </div>
                    <div>
                      <Label htmlFor={`nom-${fratrie.cle}`}>Nom du tuteur</Label>
                      <Input
                        id={`nom-${fratrie.cle}`}
                        value={nomTuteur}
                        onChange={e => setNomTuteur(e.target.value)}
                        disabled={enCours}
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor={`email-${fratrie.cle}`}>Email du parent</Label>
                    <Input
                      id={`email-${fratrie.cle}`}
                      type="email"
                      placeholder="parent@email.com"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      disabled={enCours}
                    />
                  </div>
                  <Button size="sm" onClick={() => handleEmail(fratrie)} disabled={enCours}>
                    {enCours
                      ? 'Création...'
                      : `Créer et lier pour ${fratrie.enfants.length} enfant(s)`}
                  </Button>
                </div>
              )}

              {estOuvert && ouvert.mode === 'lien' && (
                <div className="border-t border-gray-200 px-4 py-4 space-y-3 bg-gray-50">
                  <div>
                    <Label htmlFor={`recherche-${fratrie.cle}`}>Compte parent existant</Label>
                    <Input
                      id={`recherche-${fratrie.cle}`}
                      placeholder="Rechercher par email"
                      value={recherche}
                      onChange={e => setRecherche(e.target.value)}
                      disabled={enCours}
                    />
                  </div>

                  <div className="max-h-52 overflow-y-auto rounded-lg border border-gray-200 bg-white divide-y divide-gray-100">
                    {parentsFiltres.length === 0 ? (
                      <p className="px-3 py-3 text-sm text-gray-500">Aucun compte parent trouvé</p>
                    ) : (
                      parentsFiltres.map(parent => (
                        <button
                          key={parent.id}
                          type="button"
                          onClick={() => setParentChoisi(parent.id)}
                          className={`w-full text-left px-3 py-2.5 text-sm transition-colors ${
                            parentChoisi === parent.id
                              ? 'bg-[#f0fdf4] text-gray-900'
                              : 'hover:bg-gray-50 text-gray-700'
                          }`}
                        >
                          <span className="block truncate">{parent.email}</span>
                          <span className="block text-xs text-gray-500 mt-0.5">
                            {parent.nombre_enfants} enfant(s) lié(s)
                          </span>
                        </button>
                      ))
                    )}
                  </div>

                  <div>
                    <Label htmlFor={`relation-${fratrie.cle}`}>Relation</Label>
                    <Input
                      id={`relation-${fratrie.cle}`}
                      value={relation}
                      onChange={e => setRelation(e.target.value)}
                      disabled={enCours}
                    />
                  </div>

                  <Button
                    size="sm"
                    onClick={() => handleLien(fratrie)}
                    disabled={enCours || !parentChoisi}
                  >
                    {enCours
                      ? 'Liaison...'
                      : `Lier ${fratrie.enfants.length} enfant(s) au compte`}
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {isPending && <p className="text-xs text-gray-500 mt-3">Actualisation...</p>}
    </div>
  );
}
