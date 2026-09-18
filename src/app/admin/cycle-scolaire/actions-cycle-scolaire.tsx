'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Archive, RotateCcw, AlertTriangle } from 'lucide-react';
import {
  archiverElevesNonReinscrits,
  reinitialiserReinscriptions,
  demarrerNouvelleAnnee,
} from '@/lib/actions/cycle-scolaire';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

type Props = {
  periodeReinscription: boolean;
  finCycle: boolean;
  nbElevesActifs: number;
};

const PHRASE_CONFIRMATION = 'NOUVELLE ANNEE';

export function ActionsCycleScolaire({ periodeReinscription, finCycle, nbElevesActifs }: Props) {
  const router = useRouter();
  const [dialogArchivage, setDialogArchivage] = useState(false);
  const [dialogReinit, setDialogReinit] = useState(false);
  const [etapeNouvelleAnnee, setEtapeNouvelleAnnee] = useState(0);
  const [saisieConfirmation, setSaisieConfirmation] = useState('');
  const [loading, setLoading] = useState(false);

  const fermerNouvelleAnnee = () => {
    setEtapeNouvelleAnnee(0);
    setSaisieConfirmation('');
  };

  const handleNouvelleAnnee = async () => {
    setLoading(true);
    try {
      const result = await demarrerNouvelleAnnee();
      if (result.success) {
        toast.success(`${result.data || 0} élève(s) placé(s) en attente de réinscription`);
        router.refresh();
        fermerNouvelleAnnee();
      } else {
        toast.error(result.error || 'Erreur lors du démarrage de la nouvelle année');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleArchiver = async () => {
    setLoading(true);
    try {
      const result = await archiverElevesNonReinscrits();
      if (result.success) {
        toast.success(`${result.data?.nb_archivages || 0} élève(s) archivé(s) avec succès`);
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors de l\'archivage');
      }
    } catch (error) {
      toast.error('Erreur lors de l\'archivage');
    } finally {
      setLoading(false);
      setDialogArchivage(false);
    }
  };

  const handleReinitialiser = async () => {
    setLoading(true);
    try {
      const result = await reinitialiserReinscriptions();
      if (result.success) {
        toast.success(`${result.data || 0} réinscription(s) réinitialisée(s)`);
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors de la réinitialisation');
      }
    } catch (error) {
      toast.error('Erreur lors de la réinitialisation');
    } finally {
      setLoading(false);
      setDialogReinit(false);
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Actions de fin de cycle</CardTitle>
          <CardDescription>
            Actions administratives pour la gestion du cycle scolaire
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg border-2 border-red-300 bg-red-50 p-4 space-y-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
              <div>
                <p className="font-semibold text-red-900">Nouvelle année scolaire</p>
                <p className="text-sm text-red-800">
                  Archive les {nbElevesActifs} élève(s) actif(s) et les place en attente de
                  réinscription. Les groupes, professeurs et cycles ne sont pas touchés.
                </p>
              </div>
            </div>
            <Button
              variant="destructive"
              className="w-full bg-red-600 hover:bg-red-700"
              onClick={() => setEtapeNouvelleAnnee(1)}
              disabled={nbElevesActifs === 0}
            >
              <AlertTriangle className="mr-2 h-4 w-4" />
              Nouvelle année
            </Button>
          </div>

          <div className="flex gap-4">
            <Button
              variant="destructive"
              onClick={() => setDialogArchivage(true)}
              disabled={!finCycle}
            >
              <Archive className="mr-2 h-4 w-4" />
              Archiver les non réinscrits
            </Button>
            <Button
              variant="outline"
              onClick={() => setDialogReinit(true)}
            >
              <RotateCcw className="mr-2 h-4 w-4" />
              Réinitialiser les réinscriptions
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Nouvelle année - confirmation 1/3 */}
      <AlertDialog open={etapeNouvelleAnnee === 1} onOpenChange={(open) => !open && fermerNouvelleAnnee()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-red-700">
              Confirmation 1/3 — Démarrer une nouvelle année
            </AlertDialogTitle>
            <AlertDialogDescription>
              Cette action concerne <strong>{nbElevesActifs} élève(s) actif(s)</strong>. Ils seront
              tous archivés et placés en attente de réinscription. Cette opération est massive.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={(e) => {
                e.preventDefault();
                setEtapeNouvelleAnnee(2);
              }}
            >
              Continuer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Nouvelle année - confirmation 2/3 */}
      <AlertDialog open={etapeNouvelleAnnee === 2} onOpenChange={(open) => !open && fermerNouvelleAnnee()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-red-700">
              Confirmation 2/3 — Conséquences
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>Après validation :</p>
                <ul className="list-disc list-inside space-y-1">
                  <li>Les élèves sortent des groupes et des listes de présence</li>
                  <li>Une demande de réinscription est créée pour chaque élève</li>
                  <li>L&apos;historique (présences, récitations, points) est conservé</li>
                  <li>
                    Le bouton &quot;Réinscrire&quot; remet l&apos;élève dans son groupe d&apos;origine
                  </li>
                </ul>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={(e) => {
                e.preventDefault();
                setEtapeNouvelleAnnee(3);
              }}
            >
              J&apos;ai compris, continuer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Nouvelle année - confirmation 3/3 */}
      <AlertDialog open={etapeNouvelleAnnee === 3} onOpenChange={(open) => !open && fermerNouvelleAnnee()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-red-700">
              Confirmation 3/3 — Saisie obligatoire
            </AlertDialogTitle>
            <AlertDialogDescription>
              Saisissez <strong>{PHRASE_CONFIRMATION}</strong> pour débloquer le bouton final.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Input
            value={saisieConfirmation}
            onChange={(e) => setSaisieConfirmation(e.target.value)}
            placeholder={PHRASE_CONFIRMATION}
            autoComplete="off"
          />
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={(e) => {
                e.preventDefault();
                handleNouvelleAnnee();
              }}
              disabled={loading || saisieConfirmation.trim().toUpperCase() !== PHRASE_CONFIRMATION}
            >
              {loading ? 'Traitement...' : 'Démarrer la nouvelle année'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog Archivage */}
      <AlertDialog open={dialogArchivage} onOpenChange={setDialogArchivage}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archiver les élèves non réinscrits</AlertDialogTitle>
            <AlertDialogDescription>
              Cette action va passer tous les élèves actifs qui n&apos;ont pas coché &quot;Réinscrit pour l&apos;année prochaine&quot; en statut &quot;Ancien élève&quot;.
              Cette action est irréversible automatiquement mais vous pourrez les réactiver manuellement si besoin.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={handleArchiver} disabled={loading}>
              {loading ? 'Archivage...' : 'Confirmer l\'archivage'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog Réinitialisation */}
      <AlertDialog open={dialogReinit} onOpenChange={setDialogReinit}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Réinitialiser les réinscriptions</AlertDialogTitle>
            <AlertDialogDescription>
              Cette action va réinitialiser tous les flags de réinscription pour la nouvelle année scolaire.
              À faire en début d&apos;année (septembre).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={handleReinitialiser} disabled={loading}>
              {loading ? 'Réinitialisation...' : 'Confirmer'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
