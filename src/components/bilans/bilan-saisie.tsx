'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { CheckCircle2, Plus, Printer, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { enregistrerBilan, validerBilan, type BilanEleve } from '@/lib/actions/bilans';
import {
  APPRECIATIONS,
  CONSIGNE_FICHE,
  NIVEAUX_COMPETENCE,
  bilanComplet,
  type ContenuBilan,
  type NiveauCompetence,
} from '@/lib/constants/grille-bilan-arabe';
import { formatDate } from '@/lib/utils/dates';
import { cn } from '@/lib/utils';

const COULEURS: Record<NiveauCompetence, string> = {
  acquis: 'bg-green-600 text-white border-green-600',
  en_cours: 'bg-orange-500 text-white border-orange-500',
  non_acquis: 'bg-red-600 text-white border-red-600',
  ne: 'bg-gray-500 text-white border-gray-500',
};

function AjoutLigne({
  placeholder,
  onAjouter,
}: {
  placeholder: string;
  onAjouter: (valeur: string) => void;
}) {
  const [valeur, setValeur] = useState('');
  const ajouter = () => {
    if (!valeur.trim()) return;
    onAjouter(valeur.trim());
    setValeur('');
  };
  return (
    <div className="flex gap-2">
      <Input
        value={valeur}
        onChange={(e) => setValeur(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            ajouter();
          }
        }}
        placeholder={placeholder}
      />
      <Button type="button" variant="outline" onClick={ajouter}>
        <Plus className="h-4 w-4" />
      </Button>
    </div>
  );
}

export default function BilanSaisie({ bilan, basePath }: { bilan: BilanEleve; basePath: string }) {
  const router = useRouter();
  const [contenu, setContenu] = useState<ContenuBilan>(bilan.contenu);
  const [modifie, setModifie] = useState(false);
  const [enCours, setEnCours] = useState(false);

  const lectureSeule = bilan.role === 'professeur' && !bilan.periode.ouvert;
  const total = contenu.domaines.reduce((n, d) => n + d.competences.length, 0);
  const evaluees = contenu.domaines.reduce(
    (n, d) => n + d.competences.filter((c) => c.niveau !== null).length,
    0
  );
  const complet = bilanComplet(contenu);
  const derniereVersion = bilan.versions[0];

  const maj = (modif: (c: ContenuBilan) => ContenuBilan) => {
    setContenu((c) => modif(structuredClone(c)));
    setModifie(true);
  };

  const choisirNiveau = (d: number, i: number, niveau: NiveauCompetence) =>
    maj((c) => {
      const comp = c.domaines[d].competences[i];
      comp.niveau = comp.niveau === niveau ? null : niveau;
      return c;
    });

  const enregistrer = async () => {
    setEnCours(true);
    const result = await enregistrerBilan(bilan.periode.id, bilan.eleve.id, contenu);
    setEnCours(false);
    if (!result.success) {
      toast.error(result.error || 'Erreur');
      return;
    }
    setModifie(false);
    toast.success(
      bilan.role === 'admin' ? 'Bilan enregistré' : 'Bilan enregistré, en attente de validation'
    );
    router.refresh();
  };

  const valider = async () => {
    if (!bilan.bilan_id) return;
    setEnCours(true);
    const result = await validerBilan(bilan.bilan_id);
    setEnCours(false);
    if (!result.success) {
      toast.error(result.error || 'Erreur');
      return;
    }
    toast.success('Bilan validé : visible par les parents');
    router.refresh();
  };

  return (
    <div className="space-y-4 pb-24">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">
            {bilan.eleve.prenom} {bilan.eleve.nom}
          </h1>
          <p className="text-sm text-muted-foreground">
            {bilan.periode.titre} · {bilan.periode.classe_nom}
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href={`${basePath}/${bilan.periode.id}`}>Retour</Link>
        </Button>
      </div>

      {bilan.statut === 'valide' && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800 dark:bg-green-950 dark:text-green-300 dark:border-green-900">
          Validé et visible par les parents (version {derniereVersion?.numero}). Toute
          modification repassera la fiche en attente de validation ; la version validée reste
          visible par les parents.
        </div>
      )}
      {bilan.statut === 'a_valider' && derniereVersion && (
        <div className="rounded-lg border border-orange-200 bg-orange-50 p-3 text-sm text-orange-800 dark:bg-orange-950 dark:text-orange-300 dark:border-orange-900">
          Modifié depuis la version {derniereVersion.numero} : en attente de validation. Les parents
          voient toujours la version {derniereVersion.numero}.
        </div>
      )}
      {lectureSeule && (
        <div className="rounded-lg border border-border bg-muted p-3 text-sm">
          La saisie de ce bilan est fermée par l&apos;administration.
        </div>
      )}

      <Card>
        <CardContent className="pt-6 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="bilan-enseignant">Enseignant(e)</Label>
              <Input
                id="bilan-enseignant"
                value={contenu.enseignant}
                disabled={lectureSeule}
                onChange={(e) => maj((c) => ({ ...c, enseignant: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="bilan-date">Date</Label>
              <Input
                id="bilan-date"
                type="date"
                value={contenu.date_bilan}
                disabled={lectureSeule}
                onChange={(e) => maj((c) => ({ ...c, date_bilan: e.target.value }))}
              />
            </div>
          </div>
          <p className="text-sm text-muted-foreground">{CONSIGNE_FICHE}</p>
          <p className="text-sm font-medium">
            {evaluees} / {total} compétences évaluées
          </p>
        </CardContent>
      </Card>

      {contenu.domaines.map((domaine, d) => (
        <Card key={d}>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center justify-between gap-2 text-base">
              <span>
                {d + 1}. {domaine.titre}
                {domaine.personnalise && (
                  <Badge variant="outline" className="ml-2">
                    Ajoutée
                  </Badge>
                )}
              </span>
              {domaine.personnalise && !lectureSeule && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    maj((c) => ({ ...c, domaines: c.domaines.filter((_, k) => k !== d) }))
                  }
                >
                  <X className="h-4 w-4 mr-1" />
                  Retirer
                </Button>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {domaine.competences.map((comp, i) => (
              <div
                key={i}
                className="flex flex-col gap-2 border-b border-border pb-3 last:border-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <p className="text-sm flex-1">
                  {comp.libelle}
                  {comp.personnalise && !lectureSeule && (
                    <button
                      type="button"
                      className="ml-2 text-xs text-red-600 hover:underline"
                      onClick={() =>
                        maj((c) => {
                          c.domaines[d].competences.splice(i, 1);
                          return c;
                        })
                      }
                    >
                      retirer
                    </button>
                  )}
                </p>
                <div className="flex gap-1 flex-shrink-0">
                  {NIVEAUX_COMPETENCE.map((n) => (
                    <button
                      key={n.value}
                      type="button"
                      disabled={lectureSeule}
                      onClick={() => choisirNiveau(d, i, n.value)}
                      className={cn(
                        'rounded-md border px-2 py-1 text-xs font-medium min-w-[72px] transition-colors',
                        comp.niveau === n.value
                          ? COULEURS[n.value]
                          : 'border-border bg-background hover:bg-muted'
                      )}
                    >
                      {n.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {!lectureSeule && (
              <AjoutLigne
                placeholder="Ajouter une compétence évaluée"
                onAjouter={(libelle) =>
                  maj((c) => {
                    c.domaines[d].competences.push({ libelle, niveau: null, personnalise: true });
                    return c;
                  })
                }
              />
            )}
          </CardContent>
        </Card>
      ))}

      {!lectureSeule && (
        <Card>
          <CardContent className="pt-6 space-y-2">
            <Label>Ajouter une matière évaluée</Label>
            <AjoutLigne
              placeholder="Ex. : Grammaire, Hadiths…"
              onAjouter={(titre) => {
                if (contenu.domaines.some((x) => x.titre.toLowerCase() === titre.toLowerCase())) {
                  toast.error('Cette matière existe déjà');
                  return;
                }
                maj((c) => ({
                  ...c,
                  domaines: [...c.domaines, { titre, competences: [], personnalise: true }],
                }));
              }}
            />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Bilan de l&apos;enseignant(e)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {(
            [
              ['points_forts', 'Points forts'],
              ['a_retravailler', 'Compétences à retravailler en priorité'],
              ['objectifs', 'Objectifs pour la prochaine période'],
            ] as const
          ).map(([champ, label]) => (
            <div key={champ} className="space-y-1">
              <Label htmlFor={`bilan-${champ}`}>{label}</Label>
              <Textarea
                id={`bilan-${champ}`}
                rows={3}
                value={contenu[champ]}
                disabled={lectureSeule}
                onChange={(e) => maj((c) => ({ ...c, [champ]: e.target.value }))}
              />
            </div>
          ))}
          <div className="space-y-1">
            <Label>Appréciation générale</Label>
            <div className="flex flex-wrap gap-2">
              {APPRECIATIONS.map((a) => (
                <button
                  key={a.value}
                  type="button"
                  disabled={lectureSeule}
                  onClick={() =>
                    maj((c) => ({ ...c, appreciation: c.appreciation === a.value ? null : a.value }))
                  }
                  className={cn(
                    'rounded-md border px-3 py-1.5 text-sm',
                    contenu.appreciation === a.value
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'border-border bg-background hover:bg-muted'
                  )}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {(bilan.bilan_id || bilan.versions.length > 0) && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Impression et versions envoyées</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {bilan.bilan_id && (
              <Button asChild variant="outline" size="sm">
                <Link href={`/bilans/imprimer/${bilan.bilan_id}`} target="_blank">
                  <Printer className="h-4 w-4 mr-2" />
                  Imprimer la fiche en cours
                </Link>
              </Button>
            )}
            {bilan.versions.map((v) => (
              <Link
                key={v.id}
                href={`/bilans/version/${v.id}`}
                target="_blank"
                className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm hover:bg-muted/50"
              >
                <span>
                  Version {v.numero} – validée le {formatDate(v.valide_le)}
                </span>
                <Printer className="h-4 w-4 text-muted-foreground" />
              </Link>
            ))}
          </CardContent>
        </Card>
      )}

      {!lectureSeule && (
        <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-border bg-background/95 backdrop-blur p-3 md:left-auto md:right-6 md:bottom-6 md:rounded-lg md:border md:shadow-lg">
          <div className="flex items-center justify-end gap-2">
            {modifie && <span className="text-xs text-muted-foreground">Modifications non enregistrées</span>}
            <Button onClick={enregistrer} disabled={enCours || !modifie}>
              Enregistrer
            </Button>
            {bilan.role === 'admin' && bilan.statut === 'a_valider' && (
              <Button
                onClick={valider}
                disabled={enCours || modifie || !complet}
                className="bg-green-600 hover:bg-green-700"
                title={!complet ? 'Toutes les compétences doivent être évaluées' : undefined}
              >
                <CheckCircle2 className="h-4 w-4 mr-2" />
                Valider
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
