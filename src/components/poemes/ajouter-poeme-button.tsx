'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Plus } from 'lucide-react';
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

// classes absent : ajout par l'admin, le poeme est commun a toute l'ecole
export default function AjouterPoemeButton({ classes }: { classes?: { id: string; nom: string }[] }) {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [titre, setTitre] = useState('');
  const [nbVers, setNbVers] = useState('');
  const [fichier, setFichier] = useState<File | null>(null);
  const [classeIds, setClasseIds] = useState<string[]>(classes?.map((c) => c.id) ?? []);

  const reinitialiser = () => {
    setTitre('');
    setNbVers('');
    setFichier(null);
    setClasseIds(classes?.map((c) => c.id) ?? []);
  };

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fichier) {
      toast.error('Choisissez le PDF du poème');
      return;
    }

    const formData = new FormData();
    formData.append('file', fichier);
    formData.append('titre', titre);
    formData.append('nbVers', nbVers);
    classeIds.forEach((id) => formData.append('classeIds', id));

    setEnvoi(true);
    try {
      const reponse = await fetch('/api/poemes', { method: 'POST', body: formData });
      const resultat = await reponse.json().catch(() => ({}));
      if (!reponse.ok) {
        toast.error(resultat.error || "Erreur lors de l'ajout du poème");
        return;
      }
      toast.success('Poème ajouté');
      reinitialiser();
      setOuvert(false);
      router.refresh();
    } catch {
      toast.error('Réseau indisponible');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Dialog open={ouvert} onOpenChange={setOuvert}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Ajouter un poème
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={envoyer} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Ajouter un poème</DialogTitle>
            <DialogDescription>
              {classes
                ? 'Le poème sera visible par vos classes choisies et leurs parents.'
                : "Poème commun : visible dans toutes les classes de l'école."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="poeme-titre">Titre</Label>
            <Input id="poeme-titre" value={titre} onChange={(e) => setTitre(e.target.value)} required />
          </div>

          <div className="space-y-2">
            <Label htmlFor="poeme-vers">Nombre de vers</Label>
            <Input
              id="poeme-vers"
              type="number"
              inputMode="numeric"
              min={1}
              value={nbVers}
              onChange={(e) => setNbVers(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="poeme-pdf">PDF (20 Mo max)</Label>
            <Input
              id="poeme-pdf"
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => setFichier(e.target.files?.[0] ?? null)}
              required
            />
          </div>

          {classes && (
            <div className="space-y-2">
              <Label>Classes</Label>
              {classes.map((classe) => (
                <label key={classe.id} className="flex items-center gap-2 text-sm cursor-pointer">
                  <Checkbox
                    checked={classeIds.includes(classe.id)}
                    onCheckedChange={(coche) =>
                      setClasseIds((ids) =>
                        coche ? [...ids, classe.id] : ids.filter((id) => id !== classe.id)
                      )
                    }
                  />
                  {classe.nom}
                </label>
              ))}
            </div>
          )}

          <DialogFooter>
            <Button type="submit" disabled={envoi || (classes !== undefined && classeIds.length === 0)}>
              {envoi ? 'Envoi...' : 'Ajouter'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
