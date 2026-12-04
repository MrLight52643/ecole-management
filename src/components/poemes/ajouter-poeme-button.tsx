'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Pencil, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { Poeme } from '@/lib/actions/poemes';

// Ajout d'un poeme, ou modification si `poeme` est fourni (le PDF devient alors facultatif).
// admin : peut ouvrir le poeme a toutes les classes de la filiere.
export default function AjouterPoemeButton({
  classes,
  admin = false,
  poeme,
}: {
  classes: { id: string; nom: string }[];
  admin?: boolean;
  poeme?: Poeme;
}) {
  const router = useRouter();
  const initial = () => ({
    titre: poeme?.titre ?? '',
    nbVers: poeme ? String(poeme.nb_vers) : '',
    toutesClasses: poeme ? poeme.toutes_classes : admin,
    classeIds: poeme
      ? poeme.classes.map((c) => c.id).filter((id) => classes.some((c) => c.id === id))
      : admin
        ? []
        : classes.map((c) => c.id),
  });

  const [ouvert, setOuvert] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [champs, setChamps] = useState(initial);
  const [fichier, setFichier] = useState<File | null>(null);

  const changerOuvert = (valeur: boolean) => {
    if (valeur) {
      setChamps(initial());
      setFichier(null);
    }
    setOuvert(valeur);
  };

  const parClasses = !admin || !champs.toutesClasses;
  const nbVersInitial = poeme?.nb_vers;

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!poeme && !fichier) {
      toast.error('Choisissez le PDF du poème');
      return;
    }

    const formData = new FormData();
    if (fichier) formData.append('file', fichier);
    formData.append('titre', champs.titre);
    formData.append('nbVers', champs.nbVers);
    if (admin && champs.toutesClasses) formData.append('toutesClasses', '1');
    if (parClasses) champs.classeIds.forEach((id) => formData.append('classeIds', id));

    setEnvoi(true);
    try {
      const reponse = await fetch(poeme ? `/api/poemes/${poeme.id}` : '/api/poemes', {
        method: poeme ? 'PATCH' : 'POST',
        body: formData,
      });
      const resultat = await reponse.json().catch(() => ({}));
      if (!reponse.ok) {
        toast.error(resultat.error || "Erreur lors de l'enregistrement du poème");
        return;
      }
      toast.success(poeme ? 'Poème modifié' : 'Poème ajouté');
      setOuvert(false);
      router.refresh();
    } catch {
      toast.error('Réseau indisponible');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Dialog open={ouvert} onOpenChange={changerOuvert}>
      <DialogTrigger asChild>
        {poeme ? (
          <Button variant="outline" size="sm">
            <Pencil className="h-4 w-4 mr-1" />
            Modifier
          </Button>
        ) : (
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Ajouter un poème
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <form onSubmit={envoyer} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{poeme ? 'Modifier le poème' : 'Ajouter un poème'}</DialogTitle>
            <DialogDescription>
              Le poème est visible par les classes choisies et par les parents de leurs élèves.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="poeme-titre">Titre</Label>
            <Input
              id="poeme-titre"
              value={champs.titre}
              onChange={(e) => setChamps((c) => ({ ...c, titre: e.target.value }))}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="poeme-vers">Nombre de vers</Label>
            <Input
              id="poeme-vers"
              type="number"
              inputMode="numeric"
              min={1}
              value={champs.nbVers}
              onChange={(e) => setChamps((c) => ({ ...c, nbVers: e.target.value }))}
              required
            />
            {nbVersInitial !== undefined && Number(champs.nbVers) < nbVersInitial && (
              <p className="text-xs text-amber-700">
                Les élèves déjà plus loin que le vers {champs.nbVers} apparaîtront comme ayant terminé.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="poeme-pdf">
              {poeme ? 'Remplacer le PDF (facultatif, 20 Mo max)' : 'PDF (20 Mo max)'}
            </Label>
            <Input
              id="poeme-pdf"
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => setFichier(e.target.files?.[0] ?? null)}
              required={!poeme}
            />
          </div>

          <div className="space-y-2">
            <Label>Accès</Label>
            {admin && (
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <Checkbox
                  checked={champs.toutesClasses}
                  onCheckedChange={(coche) => setChamps((c) => ({ ...c, toutesClasses: coche === true }))}
                />
                Toutes les classes
              </label>
            )}
            {parClasses && (
              <div className={admin ? 'pl-6 space-y-2' : 'space-y-2'}>
                {classes.length === 0 && <p className="text-sm text-gray-500">Aucune classe</p>}
                {classes.map((classe) => (
                  <label key={classe.id} className="flex items-center gap-2 text-sm cursor-pointer">
                    <Checkbox
                      checked={champs.classeIds.includes(classe.id)}
                      onCheckedChange={(coche) =>
                        setChamps((c) => ({
                          ...c,
                          classeIds: coche
                            ? [...c.classeIds, classe.id]
                            : c.classeIds.filter((id) => id !== classe.id),
                        }))
                      }
                    />
                    {classe.nom}
                  </label>
                ))}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="submit" disabled={envoi || (parClasses && champs.classeIds.length === 0)}>
              {envoi ? 'Envoi...' : poeme ? 'Enregistrer' : 'Ajouter'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
