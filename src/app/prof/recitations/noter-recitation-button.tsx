'use client';

import { useState, useEffect, useTransition } from 'react';
import { Plus, BookOpen, AlertCircle, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  creerRecitation,
  creerDevoirRecitation,
  getDerniereProgression,
  getDevoirActifPourEleve,
  type NoteRecitation,
  type DevoirRecitation,
  type PlageSourate,
} from '@/lib/actions/recitations';
import { getClassesProfesseur, getElevesClasse, type ClasseProfesseur, type EleveClasse } from '@/lib/actions/professeur-classes';
import { SOURATES, getNombreVersets } from '@/lib/data/sourates';
import { useRouter } from 'next/navigation';
import { dateLocale } from '@/lib/utils/dates';

type SourateSupplementaire = { sourateNumero: string; versetDebut: string; versetFin: string };

function dansSeptJours(): string {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return dateLocale(d);
}

const NOTES: { value: NoteRecitation; label: string; color: string }[] = [
  { value: 'a_refaire', label: 'À refaire', color: 'bg-red-500 hover:bg-red-600' },
  { value: 'assez_bien', label: 'Assez bien', color: 'bg-orange-500 hover:bg-orange-600' },
  { value: 'bien', label: 'Bien', color: 'bg-yellow-500 hover:bg-yellow-600' },
  { value: 'tres_bien', label: 'Très bien', color: 'bg-blue-500 hover:bg-blue-600' },
  { value: 'excellent', label: 'Excellent', color: 'bg-green-500 hover:bg-green-600' },
];

interface NoterRecitationButtonProps {
  eleveId?: string;
  eleveNom?: string;
  classeId?: string;
  classeNom?: string;
  triggerVariant?: 'default' | 'row';
}

export default function NoterRecitationButton({
  eleveId: eleveIdProp,
  eleveNom,
  classeId: classeIdProp,
  classeNom,
  triggerVariant = 'default',
}: NoterRecitationButtonProps) {
  const prefill = Boolean(eleveIdProp && classeIdProp);
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  // Form state
  const [classeId, setClasseId] = useState<string>(classeIdProp || '');
  const [eleveId, setEleveId] = useState<string>(eleveIdProp || '');
  const [sourateDebutNumero, setSourateDebutNumero] = useState<string>('');
  const [sourateFinNumero, setSourateFinNumero] = useState<string>('');
  const [versetDebut, setVersetDebut] = useState<string>('');
  const [versetFin, setVersetFin] = useState<string>('');
  const [note, setNote] = useState<NoteRecitation>('bien');
  const [remarque, setRemarque] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Data
  const [classes, setClasses] = useState<ClasseProfesseur[]>([]);
  const [eleves, setEleves] = useState<EleveClasse[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [loadingEleves, setLoadingEleves] = useState(false);
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [loadingSuggestion, setLoadingSuggestion] = useState(false);
  const [devoirActif, setDevoirActif] = useState<DevoirRecitation | null>(null);

  // Devoir pour la semaine prochaine, saisi dans la foulée de la récitation du jour
  const [devoirSourateDebutNumero, setDevoirSourateDebutNumero] = useState('');
  const [devoirSourateFinNumero, setDevoirSourateFinNumero] = useState('');
  const [devoirVersetDebut, setDevoirVersetDebut] = useState('');
  const [devoirVersetFin, setDevoirVersetFin] = useState('');
  const [devoirSouratesSupp, setDevoirSouratesSupp] = useState<SourateSupplementaire[]>([]);
  const [devoirDatePrevue, setDevoirDatePrevue] = useState(dansSeptJours());
  const [devoirTouche, setDevoirTouche] = useState(false);

  // Punition saisie quand la recitation est a refaire
  const [punitionType, setPunitionType] = useState<'petite' | 'grosse'>('petite');
  const [punitionDescription, setPunitionDescription] = useState('');

  const aRefaire = note === 'a_refaire';

  // Propose par défaut la suite juste après le dernier verset récité, tant que le prof n'a pas modifié le devoir lui-même
  useEffect(() => {
    if (devoirTouche || !sourateFinNumero || !versetFin) return;

    const sFinNum = parseInt(sourateFinNumero);
    const vFin = parseInt(versetFin);
    const sourate = SOURATES.find(s => s.numero === sFinNum);
    if (!sourate || Number.isNaN(vFin)) return;

    if (vFin < sourate.nombre_versets) {
      setDevoirSourateDebutNumero(sFinNum.toString());
      setDevoirSourateFinNumero(sFinNum.toString());
      setDevoirVersetDebut((vFin + 1).toString());
    } else if (sFinNum < 114) {
      const suivante = SOURATES.find(s => s.numero === sFinNum + 1);
      if (suivante) {
        setDevoirSourateDebutNumero(suivante.numero.toString());
        setDevoirSourateFinNumero(suivante.numero.toString());
        setDevoirVersetDebut('1');
      }
    }
  }, [sourateFinNumero, versetFin, devoirTouche]);

  // Charger les classes du professeur au montage
  useEffect(() => {
    if (prefill) {
      setLoadingClasses(false);
      return;
    }

    async function chargerClasses() {
      setLoadingClasses(true);
      const result = await getClassesProfesseur();
      setLoadingClasses(false);

      if (result.success && result.data) {
        setClasses(result.data);
      } else {
        setError(result.error || 'Erreur lors du chargement des classes');
      }
    }

    chargerClasses();
  }, [prefill]);

  // Charger élèves quand classe sélectionnée
  const handleClasseChange = async (value: string) => {
    setClasseId(value);
    setEleveId('');
    setEleves([]);
    setSuggestion(null);
    setError(null);

    if (!value) return;

    setLoadingEleves(true);
    const result = await getElevesClasse(value);
    setLoadingEleves(false);

    if (result.success && result.data) {
      setEleves(result.data);
      if (result.data.length === 0) {
        setError('Aucun élève dans cette classe');
      }
    } else {
      setError(result.error || 'Erreur lors du chargement des élèves');
    }
  };

  // Charger le devoir donné à l'élève, sinon suggérer la suite de sa dernière progression
  const chargerProgression = async (value: string) => {
    setSuggestion(null);
    setDevoirActif(null);
    setVersetDebut('');
    setVersetFin('');
    setRemarque('');

    if (!value) return;

    setLoadingSuggestion(true);
    const devoirResult = await getDevoirActifPourEleve(value);

    if (devoirResult.success && devoirResult.data) {
      const devoir = devoirResult.data;
      setLoadingSuggestion(false);
      setDevoirActif(devoir);
      setSourateDebutNumero(devoir.sourate_debut_numero.toString());
      setSourateFinNumero(devoir.sourate_fin_numero.toString());
      setVersetDebut(devoir.verset_debut.toString());
      setVersetFin(devoir.verset_fin.toString());
      if (devoir.consignes) setRemarque(devoir.consignes);
      return;
    }

    const result = await getDerniereProgression(value);
    setLoadingSuggestion(false);

    if (result.success && result.data) {
      const { sourate_fin_numero, sourate_fin_nom, dernier_verset_fin } = result.data;
      const sourate = SOURATES.find(s => s.numero === sourate_fin_numero);

      if (sourate && dernier_verset_fin < sourate.nombre_versets) {
        // Continuer la même sourate
        setSuggestion(`Suite : ${sourate_fin_nom}, verset ${dernier_verset_fin + 1}`);
        setSourateDebutNumero(sourate_fin_numero.toString());
        setSourateFinNumero(sourate_fin_numero.toString());
        setVersetDebut((dernier_verset_fin + 1).toString());
      } else if (sourate && sourate_fin_numero < 114) {
        // Sourate terminée, passer à la suivante
        const sourateSuivante = SOURATES.find(s => s.numero === sourate_fin_numero + 1);
        if (sourateSuivante) {
          setSuggestion(`Nouvelle sourate : ${sourateSuivante.nom_francais}, verset 1`);
          setSourateDebutNumero(sourateSuivante.numero.toString());
          setSourateFinNumero(sourateSuivante.numero.toString());
          setVersetDebut('1');
        }
      }
    }
  };

  // Charger dernière progression quand élève sélectionné
  const handleEleveChange = async (value: string) => {
    setEleveId(value);
    await chargerProgression(value);
  };

  // Mode pré-rempli : charger la progression à l'ouverture
  useEffect(() => {
    if (open && prefill && eleveIdProp) {
      chargerProgression(eleveIdProp);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, prefill, eleveIdProp]);

  // Validation et soumission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!classeId || !eleveId || !sourateDebutNumero || !sourateFinNumero || !versetDebut || !versetFin) {
      setError('Tous les champs sont obligatoires');
      return;
    }

    const vDebut = parseInt(versetDebut);
    const vFin = parseInt(versetFin);
    const sDebutNum = parseInt(sourateDebutNumero);
    const sFinNum = parseInt(sourateFinNumero);

    if (vDebut < 1 || vFin < 1) {
      setError('Versets invalides');
      return;
    }

    if (sFinNum < sDebutNum) {
      setError('La sourate de fin doit être >= à la sourate de début');
      return;
    }

    const sourateDebut = SOURATES.find(s => s.numero === sDebutNum);
    const sourateFin = SOURATES.find(s => s.numero === sFinNum);

    if (!sourateDebut || !sourateFin) {
      setError('Sourate invalide');
      return;
    }

    // Si même sourate, vérifier versets
    if (sDebutNum === sFinNum) {
      if (vFin < vDebut) {
        setError('Verset de fin doit être >= verset de début pour une même sourate');
        return;
      }
      if (vFin > sourateDebut.nombre_versets) {
        setError(`Cette sourate ne contient que ${sourateDebut.nombre_versets} versets`);
        return;
      }
    }

    // Vérifier verset_debut pour sourate début
    if (vDebut > sourateDebut.nombre_versets) {
      setError(`${sourateDebut.nom_francais} ne contient que ${sourateDebut.nombre_versets} versets`);
      return;
    }

    // Vérifier verset_fin pour sourate fin
    if (vFin > sourateFin.nombre_versets) {
      setError(`${sourateFin.nom_francais} ne contient que ${sourateFin.nombre_versets} versets`);
      return;
    }

    // Devoir pour la semaine prochaine : optionnel, la plage principale n'est retenue que si "Verset fin" est renseigné
    // Aucun nouveau devoir tant que la recitation est a refaire
    const devoirPlages: PlageSourate[] = [];

    if (!aRefaire && devoirVersetFin.trim()) {
      if (!devoirSourateDebutNumero || !devoirSourateFinNumero || !devoirVersetDebut || !devoirDatePrevue) {
        setError('Complétez tous les champs du devoir, ou laissez "Verset fin" du devoir vide pour ne pas en donner');
        return;
      }

      const dsDebutNum = parseInt(devoirSourateDebutNumero);
      const dsFinNum = parseInt(devoirSourateFinNumero);
      const dvDebut = parseInt(devoirVersetDebut);
      const dvFin = parseInt(devoirVersetFin);
      const devoirSourateDebut = SOURATES.find(s => s.numero === dsDebutNum);
      const devoirSourateFin = SOURATES.find(s => s.numero === dsFinNum);

      if (!devoirSourateDebut || !devoirSourateFin) {
        setError('Sourate du devoir invalide');
        return;
      }

      if (dsFinNum < dsDebutNum) {
        setError('Devoir : la sourate de fin doit être >= à la sourate de début');
        return;
      }

      if (dsDebutNum === dsFinNum && dvFin < dvDebut) {
        setError('Devoir : verset de fin doit être >= verset de début pour une même sourate');
        return;
      }

      devoirPlages.push({
        sourateDebutNumero: dsDebutNum,
        sourateDebutNom: devoirSourateDebut.nom_francais,
        sourateFinNumero: dsFinNum,
        sourateFinNom: devoirSourateFin.nom_francais,
        versetDebut: dvDebut,
        versetFin: dvFin,
      });
    }

    // Sourates supplementaires du devoir : une plage par sourate, elles n'ont pas besoin de se suivre
    for (const ligne of devoirSouratesSupp) {
      if (!ligne.sourateNumero || !ligne.versetDebut || !ligne.versetFin) {
        setError('Complétez les sourates supplémentaires du devoir, ou supprimez les lignes vides');
        return;
      }

      const numero = parseInt(ligne.sourateNumero);
      const sourate = SOURATES.find((s) => s.numero === numero);

      if (!sourate) {
        setError('Sourate supplémentaire invalide');
        return;
      }

      const lvDebut = parseInt(ligne.versetDebut);
      const lvFin = parseInt(ligne.versetFin);

      if (lvFin < lvDebut) {
        setError(`Devoir : ${sourate.nom_francais} - verset de fin doit être >= verset de début`);
        return;
      }

      if (lvFin > sourate.nombre_versets) {
        setError(`Devoir : ${sourate.nom_francais} ne contient que ${sourate.nombre_versets} versets`);
        return;
      }

      devoirPlages.push({
        sourateDebutNumero: numero,
        sourateDebutNom: sourate.nom_francais,
        sourateFinNumero: numero,
        sourateFinNom: sourate.nom_francais,
        versetDebut: lvDebut,
        versetFin: lvFin,
      });
    }

    if (devoirPlages.length > 0 && !devoirDatePrevue) {
      setError('Indiquez la date du devoir');
      return;
    }

    startTransition(async () => {
      const result = await creerRecitation({
        eleveId,
        classeId,
        sourateDebutNumero: sDebutNum,
        sourateDebutNom: sourateDebut.nom_francais,
        sourateFinNumero: sFinNum,
        sourateFinNom: sourateFin.nom_francais,
        versetDebut: vDebut,
        versetFin: vFin,
        note,
        remarque: remarque.trim() || undefined,
        devoirId: devoirActif?.id,
        punition:
          aRefaire && punitionDescription.trim()
            ? { type: punitionType, description: punitionDescription.trim() }
            : undefined,
      });

      if (!result.success) {
        setError(result.error || 'Erreur lors de la création');
        return;
      }

      if (devoirPlages.length > 0) {
        const devoirResult = await creerDevoirRecitation({
          eleveId,
          classeId,
          plages: devoirPlages,
          datePrevue: devoirDatePrevue,
        });
        if (!devoirResult.success) {
          console.error('[NoterRecitationButton] Échec création devoir:', devoirResult.error);
        }
      }

      // Succès : reset + close
      setOpen(false);
      resetForm();
      router.refresh();
    });
  };

  const ajouterDevoirSourate = () => {
    setDevoirSouratesSupp((prev) => [...prev, { sourateNumero: '', versetDebut: '', versetFin: '' }]);
  };

  const majDevoirSourate = (index: number, valeurs: Partial<SourateSupplementaire>) => {
    setDevoirSouratesSupp((prev) => prev.map((ligne, i) => (i === index ? { ...ligne, ...valeurs } : ligne)));
  };

  const supprimerDevoirSourate = (index: number) => {
    setDevoirSouratesSupp((prev) => prev.filter((_, i) => i !== index));
  };

  const resetForm = () => {
    setClasseId(classeIdProp || '');
    setEleveId(eleveIdProp || '');
    setSourateDebutNumero('');
    setSourateFinNumero('');
    setVersetDebut('');
    setVersetFin('');
    setNote('bien');
    setRemarque('');
    setError(null);
    setSuggestion(null);
    setDevoirActif(null);
    setDevoirSourateDebutNumero('');
    setDevoirSourateFinNumero('');
    setDevoirVersetDebut('');
    setDevoirVersetFin('');
    setDevoirSouratesSupp([]);
    setDevoirDatePrevue(dansSeptJours());
    setDevoirTouche(false);
    setPunitionType('petite');
    setPunitionDescription('');
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
      setOpen(isOpen);
      if (!isOpen) resetForm();
    }}>
      <DialogTrigger asChild>
        {triggerVariant === 'row' ? (
          <Button variant="outline" size="sm">
            <BookOpen className="h-4 w-4 mr-2" />
            Réciter
          </Button>
        ) : (
          <Button size="lg">
            <Plus className="h-5 w-5 mr-2" />
            Noter une récitation
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookOpen className="h-6 w-6" />
            Noter une récitation du Coran
          </DialogTitle>
          <DialogDescription>
            Enregistrez la récitation d&apos;un élève avec sa progression
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {prefill ? (
            <div className="rounded-md border bg-gray-50 p-3">
              <p className="font-medium text-gray-900">{eleveNom}</p>
              {classeNom && <p className="text-sm text-gray-600">{classeNom}</p>}
            </div>
          ) : (
            <>
              {/* Sélection Classe */}
              <div>
                <Label htmlFor="classe">Classe *</Label>
                {loadingClasses ? (
                  <p className="text-sm text-gray-500 py-2">Chargement de vos classes...</p>
                ) : classes.length === 0 ? (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3">
                    <p className="text-sm text-yellow-800">Aucune classe affectée</p>
                  </div>
                ) : (
                  <Select value={classeId} onValueChange={handleClasseChange} disabled={isPending}>
                    <SelectTrigger id="classe">
                      <SelectValue placeholder="Sélectionnez une classe" />
                    </SelectTrigger>
                    <SelectContent>
                      {classes.map((classe) => (
                        <SelectItem key={classe.id} value={classe.id}>
                          {classe.nom}
                          {classe.niveau && ` - ${classe.niveau}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* Sélection Élève */}
              {classeId && (
                <div>
                  <Label htmlFor="eleve">Élève *</Label>
                  {loadingEleves ? (
                    <p className="text-sm text-gray-500">Chargement des élèves...</p>
                  ) : (
                    <Select value={eleveId} onValueChange={handleEleveChange} disabled={isPending}>
                      <SelectTrigger id="eleve">
                        <SelectValue placeholder="Sélectionnez un élève" />
                      </SelectTrigger>
                      <SelectContent>
                        {eleves.map((eleve) => (
                          <SelectItem key={eleve.id} value={eleve.id}>
                            {eleve.prenom} {eleve.nom}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              )}
            </>
          )}

          {/* Devoir assigné à l'avance : prérempli, modifiable librement ci-dessous */}
          {devoirActif && (
            <div className="bg-purple-50 border border-purple-200 rounded-md p-3 flex items-start">
              <Sparkles className="h-5 w-5 text-purple-600 mr-2 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-purple-900">
                  Devoir donné pour le {new Date(devoirActif.date_prevue).toLocaleDateString('fr-FR')}
                </p>
                <p className="text-sm text-purple-800">
                  {devoirActif.sourate_debut_nom}
                  {devoirActif.sourate_fin_numero !== devoirActif.sourate_debut_numero && ` → ${devoirActif.sourate_fin_nom}`}
                  {' '}(v.{devoirActif.verset_debut}-{devoirActif.verset_fin})
                </p>
              </div>
            </div>
          )}

          {/* Suggestion automatique */}
          {loadingSuggestion && (
            <div className="bg-blue-50 border border-blue-200 rounded-md p-3 flex items-center">
              <Sparkles className="h-5 w-5 text-blue-600 mr-2 animate-pulse" />
              <p className="text-sm text-blue-800">Chargement de la progression...</p>
            </div>
          )}

          {suggestion && (
            <div className="bg-green-50 border border-green-200 rounded-md p-3 flex items-center">
              <Sparkles className="h-5 w-5 text-green-600 mr-2" />
              <div>
                <p className="text-sm font-medium text-green-900">Suggestion automatique</p>
                <p className="text-sm text-green-800">{suggestion}</p>
              </div>
            </div>
          )}

          {/* Sélection Sourate Début */}
          {eleveId && (
            <div>
              <Label htmlFor="sourate-debut">Sourate de début *</Label>
              <Select
                value={sourateDebutNumero}
                onValueChange={(value) => {
                  setSourateDebutNumero(value);
                  // Sourate fin suit la sourate début tant qu'elle ne couvre pas au moins cette sourate
                  // (ex: suggestion automatique restée sur une sourate antérieure)
                  if (!sourateFinNumero || parseInt(sourateFinNumero) < parseInt(value)) {
                    setSourateFinNumero(value);
                  }
                }}
                disabled={isPending}
              >
                <SelectTrigger id="sourate-debut">
                  <SelectValue placeholder="Sélectionnez la sourate de début" />
                </SelectTrigger>
                <SelectContent className="max-h-[300px]">
                  {SOURATES.map((sourate) => (
                    <SelectItem key={sourate.numero} value={sourate.numero.toString()}>
                      {sourate.numero}. {sourate.nom_arabe} - {sourate.nom_francais}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Sélection Sourate Fin */}
          {sourateDebutNumero && (
            <div>
              <Label htmlFor="sourate-fin">Sourate de fin *</Label>
              <Select value={sourateFinNumero} onValueChange={setSourateFinNumero} disabled={isPending}>
                <SelectTrigger id="sourate-fin">
                  <SelectValue placeholder="Sélectionnez la sourate de fin" />
                </SelectTrigger>
                <SelectContent className="max-h-[300px]">
                  {SOURATES.filter((s) => s.numero >= parseInt(sourateDebutNumero)).map((sourate) => (
                    <SelectItem key={sourate.numero} value={sourate.numero.toString()}>
                      {sourate.numero}. {sourate.nom_arabe} - {sourate.nom_francais}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-gray-500 mt-1">
                Par défaut égale à la sourate de début (récitation d&apos;une seule sourate)
              </p>
            </div>
          )}

          {/* Versets */}
          {sourateDebutNumero && sourateFinNumero && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="verset-debut">Verset début *</Label>
                <Input
                  id="verset-debut"
                  type="number"
                  min="1"
                  max={getNombreVersets(parseInt(sourateDebutNumero))}
                  value={versetDebut}
                  onChange={(e) => setVersetDebut(e.target.value)}
                  disabled={isPending}
                  required
                  placeholder="1"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Dans {SOURATES.find(s => s.numero === parseInt(sourateDebutNumero))?.nom_francais} (
                  {getNombreVersets(parseInt(sourateDebutNumero))} versets)
                </p>
              </div>
              <div>
                <Label htmlFor="verset-fin">Verset fin *</Label>
                <Input
                  id="verset-fin"
                  type="number"
                  min="1"
                  max={getNombreVersets(parseInt(sourateFinNumero))}
                  value={versetFin}
                  onChange={(e) => setVersetFin(e.target.value)}
                  disabled={isPending}
                  required
                  placeholder={getNombreVersets(parseInt(sourateFinNumero)).toString()}
                />
                <p className="text-xs text-gray-500 mt-1">
                  Dans {SOURATES.find(s => s.numero === parseInt(sourateFinNumero))?.nom_francais} (
                  {getNombreVersets(parseInt(sourateFinNumero))} versets)
                </p>
              </div>
            </div>
          )}

          {/* Devoir pour la semaine prochaine : reprend juste après le dernier verset récité, modifiable */}
          {versetFin && !aRefaire && (
            <div className="border-t pt-4">
              <Label className="text-purple-900">Devoir pour la semaine prochaine (optionnel)</Label>
              <p className="text-xs text-gray-500 mb-2">
                Reprend automatiquement juste après le dernier verset récité ci-dessus — ajustez le verset de fin voulu
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="devoir-sourate-debut" className="text-xs">Sourate début</Label>
                  <Select
                    value={devoirSourateDebutNumero}
                    onValueChange={(value) => {
                      setDevoirTouche(true);
                      setDevoirSourateDebutNumero(value);
                      if (!devoirSourateFinNumero || parseInt(devoirSourateFinNumero) < parseInt(value)) {
                        setDevoirSourateFinNumero(value);
                      }
                    }}
                    disabled={isPending}
                  >
                    <SelectTrigger id="devoir-sourate-debut">
                      <SelectValue placeholder="Sourate" />
                    </SelectTrigger>
                    <SelectContent className="max-h-[300px]">
                      {SOURATES.map((sourate) => (
                        <SelectItem key={sourate.numero} value={sourate.numero.toString()}>
                          {sourate.numero}. {sourate.nom_arabe} - {sourate.nom_francais}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="devoir-sourate-fin" className="text-xs">Sourate fin</Label>
                  <Select
                    value={devoirSourateFinNumero}
                    onValueChange={(value) => {
                      setDevoirTouche(true);
                      setDevoirSourateFinNumero(value);
                    }}
                    disabled={isPending || !devoirSourateDebutNumero}
                  >
                    <SelectTrigger id="devoir-sourate-fin">
                      <SelectValue placeholder="Sourate" />
                    </SelectTrigger>
                    <SelectContent className="max-h-[300px]">
                      {SOURATES.filter((s) => s.numero >= parseInt(devoirSourateDebutNumero || '1')).map((sourate) => (
                        <SelectItem key={sourate.numero} value={sourate.numero.toString()}>
                          {sourate.numero}. {sourate.nom_arabe} - {sourate.nom_francais}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
                <div>
                  <Label htmlFor="devoir-verset-debut" className="text-xs">Verset début</Label>
                  <Input
                    id="devoir-verset-debut"
                    type="number"
                    min="1"
                    max={devoirSourateDebutNumero ? getNombreVersets(parseInt(devoirSourateDebutNumero)) : undefined}
                    value={devoirVersetDebut}
                    onChange={(e) => {
                      setDevoirTouche(true);
                      setDevoirVersetDebut(e.target.value);
                    }}
                    disabled={isPending}
                    placeholder="1"
                  />
                  {devoirSourateDebutNumero && (
                    <p className="text-xs text-gray-500 mt-1">
                      Dans {SOURATES.find(s => s.numero === parseInt(devoirSourateDebutNumero))?.nom_francais} (
                      {getNombreVersets(parseInt(devoirSourateDebutNumero))} versets)
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="devoir-verset-fin" className="text-xs">Verset fin</Label>
                  <Input
                    id="devoir-verset-fin"
                    type="number"
                    min="1"
                    max={devoirSourateFinNumero ? getNombreVersets(parseInt(devoirSourateFinNumero)) : undefined}
                    value={devoirVersetFin}
                    onChange={(e) => setDevoirVersetFin(e.target.value)}
                    disabled={isPending}
                    placeholder={devoirSourateFinNumero ? getNombreVersets(parseInt(devoirSourateFinNumero)).toString() : "Jusqu'où ?"}
                  />
                  {devoirSourateFinNumero && (
                    <p className="text-xs text-gray-500 mt-1">
                      Dans {SOURATES.find(s => s.numero === parseInt(devoirSourateFinNumero))?.nom_francais} (
                      {getNombreVersets(parseInt(devoirSourateFinNumero))} versets)
                    </p>
                  )}
                </div>
              </div>

              {/* Sourates supplémentaires : pour les sourates qui ne se suivent pas */}
              <div className="mt-3">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Autres sourates</Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={ajouterDevoirSourate}
                    disabled={isPending}
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Ajouter une sourate
                  </Button>
                </div>

                {devoirSouratesSupp.length > 0 && (
                  <div className="space-y-2 mt-1">
                    {devoirSouratesSupp.map((ligne, index) => (
                      <div key={index} className="flex items-end gap-2">
                        <div className="flex-1 min-w-0">
                          <Select
                            value={ligne.sourateNumero}
                            onValueChange={(value) =>
                              majDevoirSourate(index, {
                                sourateNumero: value,
                                versetDebut: '1',
                                versetFin: getNombreVersets(parseInt(value)).toString(),
                              })
                            }
                            disabled={isPending}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Sourate" />
                            </SelectTrigger>
                            <SelectContent className="max-h-[300px]">
                              {SOURATES.map((sourate) => (
                                <SelectItem key={sourate.numero} value={sourate.numero.toString()}>
                                  {sourate.numero}. {sourate.nom_arabe} - {sourate.nom_francais}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <Input
                          type="number"
                          min="1"
                          max={ligne.sourateNumero ? getNombreVersets(parseInt(ligne.sourateNumero)) : undefined}
                          value={ligne.versetDebut}
                          onChange={(e) => majDevoirSourate(index, { versetDebut: e.target.value })}
                          disabled={isPending || !ligne.sourateNumero}
                          className="w-20"
                          placeholder="v. dèb"
                        />
                        <Input
                          type="number"
                          min="1"
                          max={ligne.sourateNumero ? getNombreVersets(parseInt(ligne.sourateNumero)) : undefined}
                          value={ligne.versetFin}
                          onChange={(e) => majDevoirSourate(index, { versetFin: e.target.value })}
                          disabled={isPending || !ligne.sourateNumero}
                          className="w-20"
                          placeholder="v. fin"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => supprimerDevoirSourate(index)}
                          disabled={isPending}
                        >
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-3">
                <Label htmlFor="devoir-date" className="text-xs">Pour le</Label>
                <Input
                  id="devoir-date"
                  type="date"
                  value={devoirDatePrevue}
                  onChange={(e) => setDevoirDatePrevue(e.target.value)}
                  disabled={isPending}
                />
              </div>
            </div>
          )}

          {/* Sélection Note */}
          {versetFin && (
            <div>
              <Label>Note *</Label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mt-2">
                {NOTES.map((n) => (
                  <Button
                    key={n.value}
                    type="button"
                    variant={note === n.value ? 'default' : 'outline'}
                    className={note === n.value ? `${n.color} text-white` : ''}
                    onClick={() => setNote(n.value)}
                    disabled={isPending}
                  >
                    {n.label}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* Punition : uniquement quand la récitation est à refaire */}
          {versetFin && aRefaire && (
            <div className="border border-red-200 bg-red-50 rounded-md p-3 space-y-3">
              <div>
                <Label className="text-red-900">Punition (optionnel)</Label>
                <p className="text-xs text-red-700">
                  Visible par les parents. Laissez vide pour ne pas donner de punition.
                </p>
              </div>

              <div>
                <Label htmlFor="punition-type" className="text-xs">Type</Label>
                <Select
                  value={punitionType}
                  onValueChange={(value) => setPunitionType(value as 'petite' | 'grosse')}
                  disabled={isPending}
                >
                  <SelectTrigger id="punition-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="petite">Petite punition</SelectItem>
                    <SelectItem value="grosse">Grosse punition</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="punition-description" className="text-xs">Punition à faire</Label>
                <Textarea
                  id="punition-description"
                  placeholder="Ex: Recopier 10 fois la sourate et la réciter la semaine prochaine"
                  value={punitionDescription}
                  onChange={(e) => setPunitionDescription(e.target.value)}
                  rows={3}
                  disabled={isPending}
                />
              </div>
            </div>
          )}

          {/* Remarque */}
          <div>
            <Label htmlFor="remarque">Remarque (optionnel)</Label>
            <Textarea
              id="remarque"
              placeholder="Ex: Très bonne prononciation, à travailler le tajwid..."
              value={remarque}
              onChange={(e) => setRemarque(e.target.value)}
              rows={3}
              disabled={isPending}
            />
          </div>

          {/* Erreur */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-md p-3 flex items-start">
              <AlertCircle className="h-5 w-5 text-red-600 mr-2 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              Annuler
            </Button>
            <Button
              type="submit"
              disabled={isPending || !classeId || !eleveId || !sourateDebutNumero || !sourateFinNumero || !versetDebut || !versetFin}
            >
              {isPending ? 'Enregistrement...' : 'Enregistrer la récitation'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
