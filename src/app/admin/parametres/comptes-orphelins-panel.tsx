'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { UserPlus, Link as LinkIcon, Warning, X } from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { lierFratrieParEmailTuteur, rattacherFratrie } from '@/lib/actions/parents-admin';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const LIBELLE_ROLE: Record<string, string> = {
  admin: 'Admin',
  professeur: 'Prof',
  parent: 'Parent',
};

const CLASSE_ROLE: Record<string, string> = {
  admin: 'bg-purple-50 text-purple-700',
  professeur: 'bg-blue-50 text-blue-700',
  parent: 'bg-gray-100 text-gray-600',
};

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

type CompteRattachable = {
  id: string;
  email: string;
  roles: string[];
  actif: boolean;
  nombre_enfants: number;
};

export interface ComptesOrphelinsPanelProps {
  eleves: EleveOrphelin[];
  comptes: CompteRattachable[];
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

export function ComptesOrphelinsPanel({ eleves, comptes }: ComptesOrphelinsPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [ouvert, setOuvert] = useState<ModeOuvert>(null);
  const [enCours, setEnCours] = useState(false);

  const [email, setEmail] = useState('');
  const [nomTuteur, setNomTuteur] = useState('');
  const [prenomTuteur, setPrenomTuteur] = useState('');

  const [recherche, setRecherche] = useState('');
  const [comptesChoisis, setComptesChoisis] = useState<string[]>([]);
  const [relation, setRelation] = useState('parent');
  const [filtreRole, setFiltreRole] = useState<'tous' | 'parent' | 'admin' | 'professeur'>('tous');
  const [emailLien, setEmailLien] = useState('');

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
    setComptesChoisis([]);
    setRelation('parent');
    setFiltreRole('tous');
    setEmailLien('');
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

  const basculerCompte = (id: string) => {
    setComptesChoisis(actuels =>
      actuels.includes(id) ? actuels.filter(x => x !== id) : [...actuels, id]
    );
  };

  const handleLien = async (fratrie: Fratrie) => {
    const eleveIds = fratrie.enfants.map(e => e.id);
    const emailsSaisis = emailLien
      .split(/[\s,;]+/)
      .map(e => e.trim())
      .filter(Boolean);

    if (comptesChoisis.length === 0 && emailsSaisis.length === 0) {
      toast.error('Sélectionnez un compte ou saisissez un email');
      return;
    }

    setEnCours(true);
    const result = await rattacherFratrie({
      eleveIds,
      comptesIds: comptesChoisis,
      emails: emailsSaisis,
      relation,
      nomTuteur: fratrie.nomTuteur || fratrie.enfants[0].nom,
      prenomTuteur: fratrie.prenomTuteur || fratrie.enfants[0].prenom,
    });
    setEnCours(false);

    if (!result.success) {
      toast.error(result.error || 'Erreur lors de la liaison');
      return;
    }

    toast.success(result.message || 'Fratrie rattachée');
    fermer();
    startTransition(() => router.refresh());
  };

  const comptesFiltres = comptes
    .filter(c => (filtreRole === 'tous' ? true : c.roles.includes(filtreRole)))
    .filter(c =>
      recherche.trim() ? c.email.toLowerCase().includes(recherche.toLowerCase().trim()) : true
    );

  const comptesAffiches = recherche.trim() ? comptesFiltres : comptesFiltres.slice(0, 12);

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
                      Rattacher un compte
                    </Button>
                    <Button size="sm" onClick={() => ouvrirEmail(fratrie)}>
                      <UserPlus size={14} className="mr-1.5" />
                      Renseigner le tuteur
                    </Button>
                  </div>
                )}
              </div>

              {estOuvert && ouvert.mode === 'email' && (
                <div className="border-t border-gray-200 px-4 py-4 space-y-3 bg-gray-50">
                  <div className="rounded-lg bg-white border border-gray-200 px-3 py-2.5">
                    <p className="text-xs font-medium text-gray-900">Renseigner le tuteur</p>
                    <p className="text-xs text-gray-600 mt-1">
                      Met à jour la fiche des {fratrie.enfants.length} enfant(s) (email, nom et
                      prénom du tuteur), puis crée le compte parent et lui envoie ses identifiants.
                      Si un compte existe déjà avec cette adresse, il est rattaché et conserve son
                      mot de passe.
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      À utiliser quand l&apos;adresse saisie est bien celle du parent de la fratrie.
                    </p>
                  </div>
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
                  <div className="rounded-lg bg-white border border-gray-200 px-3 py-2.5">
                    <p className="text-xs font-medium text-gray-900">Rattacher un compte</p>
                    <p className="text-xs text-gray-600 mt-1">
                      Donne l&apos;accès aux {fratrie.enfants.length} enfant(s) à un ou plusieurs
                      comptes, sans modifier leur fiche. Le rôle parent est ajouté à chaque compte
                      s&apos;il ne l&apos;a pas, sinon il ne verrait rien.
                    </p>
                  </div>

                  <div>
                    <Label htmlFor={`recherche-${fratrie.cle}`}>
                      Comptes de l&apos;organisation
                      {comptesChoisis.length > 0 && (
                        <span className="ml-1.5 text-xs font-normal text-[#2dc5b2]">
                          {comptesChoisis.length} sélectionné(s)
                        </span>
                      )}
                    </Label>
                    <Input
                      id={`recherche-${fratrie.cle}`}
                      placeholder="Rechercher par email"
                      value={recherche}
                      onChange={e => setRecherche(e.target.value)}
                      disabled={enCours}
                    />
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(['tous', 'parent', 'professeur', 'admin'] as const).map(r => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setFiltreRole(r)}
                        disabled={enCours}
                        className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                          filtreRole === r
                            ? 'bg-gray-900 text-white'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        {r === 'tous' ? 'Tous' : LIBELLE_ROLE[r]}
                      </button>
                    ))}
                  </div>

                  <div className="max-h-52 overflow-y-auto rounded-lg border border-gray-200 bg-white divide-y divide-gray-100">
                    {comptesAffiches.length === 0 ? (
                      <p className="px-3 py-3 text-sm text-gray-500">Aucun compte trouvé</p>
                    ) : (
                      comptesAffiches.map(compte => (
                        <label
                          key={compte.id}
                          className={`block w-full text-left px-3 py-2.5 text-sm transition-colors cursor-pointer ${
                            comptesChoisis.includes(compte.id)
                              ? 'bg-[#f0fdf4] text-gray-900'
                              : 'hover:bg-gray-50 text-gray-700'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={comptesChoisis.includes(compte.id)}
                              onChange={() => basculerCompte(compte.id)}
                              disabled={enCours}
                              className="h-4 w-4 rounded border-gray-300 accent-[#2dc5b2] flex-shrink-0"
                            />
                            <span className="truncate">{compte.email}</span>
                            {compte.roles.map(r => (
                              <span
                                key={r}
                                className={`rounded px-1.5 py-0.5 text-[10px] font-medium flex-shrink-0 ${
                                  CLASSE_ROLE[r] || 'bg-gray-100 text-gray-600'
                                }`}
                              >
                                {LIBELLE_ROLE[r] || r}
                              </span>
                            ))}
                            {!compte.actif && (
                              <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-medium text-red-600 flex-shrink-0">
                                Inactif
                              </span>
                            )}
                          </span>
                          <span className="block text-xs text-gray-500 mt-0.5 pl-6">
                            {compte.nombre_enfants} enfant(s) lié(s)
                          </span>
                        </label>
                      ))
                    )}
                  </div>

                  {!recherche.trim() && comptesFiltres.length > comptesAffiches.length && (
                    <p className="text-xs text-gray-500">
                      {comptesFiltres.length - comptesAffiches.length} autre(s) compte(s) — affinez
                      par email pour les voir.
                    </p>
                  )}

                  <div>
                    <Label htmlFor={`email-lien-${fratrie.cle}`}>
                      Et / ou n&apos;importe quels emails
                    </Label>
                    <Input
                      id={`email-lien-${fratrie.cle}`}
                      placeholder="pere@email.com, mere@email.com"
                      value={emailLien}
                      onChange={e => setEmailLien(e.target.value)}
                      disabled={enCours}
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      {emailLien.trim()
                        ? "Les emails saisis s'ajoutent aux comptes cochés. Pour chacun : si le compte existe, le rôle parent lui est ajouté ; sinon le compte est créé et ses identifiants envoyés."
                        : "Plusieurs adresses acceptées, séparées par une virgule ou un espace. Compte existant ou non."}
                    </p>
                  </div>

                  <div>
                    <Label>Relation avec les enfants</Label>
                    <Select value={relation} onValueChange={setRelation} disabled={enCours}>
                      <SelectTrigger className="w-full sm:w-[200px]">
                        <SelectValue placeholder="Choisir une relation" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="parent">Parent</SelectItem>
                        <SelectItem value="professeur">Professeur</SelectItem>
                        <SelectItem value="admin">Admin</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <Button
                    size="sm"
                    onClick={() => handleLien(fratrie)}
                    disabled={enCours || (comptesChoisis.length === 0 && !emailLien.trim())}
                  >
                    {enCours
                      ? 'Liaison...'
                      : `Rattacher ${fratrie.enfants.length} enfant(s)`}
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
