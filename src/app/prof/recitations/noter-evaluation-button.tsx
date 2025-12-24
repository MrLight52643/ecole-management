'use client';

import { useState, useTransition } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { creerEvaluationArabe } from '@/lib/actions/evaluations-arabe';
import { APPRECIATIONS } from '@/lib/constants/evaluations-arabe';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';

interface NoterEvaluationButtonProps {
  classes: Array<{
    id: string;
    nom: string;
    eleves: Array<{
      id: string;
      nom: string;
      prenom: string;
    }>;
  }>;
  professeurId: string;
}

export default function NoterEvaluationButton({ classes, professeurId }: NoterEvaluationButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [formData, setFormData] = useState({
    classe_id: '',
    eleve_id: '',
    date_evaluation: new Date().toISOString().split('T')[0],
    appreciation: '' as typeof APPRECIATIONS[number],
    commentaire: '',
  });

  const classeSelectionnee = classes.find((c) => c.id === formData.classe_id);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.classe_id || !formData.eleve_id || !formData.appreciation || !formData.commentaire.trim()) {
      toast.error('Veuillez remplir tous les champs obligatoires');
      return;
    }

    startTransition(async () => {
      const result = await creerEvaluationArabe({
        eleve_id: formData.eleve_id,
        classe_id: formData.classe_id,
        professeur_id: professeurId,
        date_evaluation: formData.date_evaluation,
        appreciation: formData.appreciation,
        commentaire: formData.commentaire,
      });

      if (result.success) {
        toast.success('Évaluation enregistrée avec succès');
        setFormData({
          classe_id: '',
          eleve_id: '',
          date_evaluation: new Date().toISOString().split('T')[0],
          appreciation: '' as typeof APPRECIATIONS[number],
          commentaire: '',
        });
        setOpen(false);
        router.refresh();
      } else {
        toast.error(result.error || "Erreur lors de l'enregistrement de l'évaluation");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Noter une évaluation
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Noter une évaluation Arabe</DialogTitle>
          <DialogDescription>
            Enregistrez l&apos;évaluation d&apos;un élève en langue arabe
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Date */}
          <div className="space-y-2">
            <Label htmlFor="date">Date de l&apos;évaluation *</Label>
            <Input
              id="date"
              type="date"
              value={formData.date_evaluation}
              onChange={(e) => setFormData({ ...formData, date_evaluation: e.target.value })}
              required
            />
          </div>

          {/* Classe */}
          <div className="space-y-2">
            <Label htmlFor="classe">Classe *</Label>
            <Select
              value={formData.classe_id}
              onValueChange={(value) =>
                setFormData({ ...formData, classe_id: value, eleve_id: '' })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Sélectionnez une classe" />
              </SelectTrigger>
              <SelectContent>
                {classes.map((classe) => (
                  <SelectItem key={classe.id} value={classe.id}>
                    {classe.nom}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Élève */}
          <div className="space-y-2">
            <Label htmlFor="eleve">Élève *</Label>
            <Select
              value={formData.eleve_id}
              onValueChange={(value) => setFormData({ ...formData, eleve_id: value })}
              disabled={!formData.classe_id}
            >
              <SelectTrigger>
                <SelectValue placeholder="Sélectionnez un élève" />
              </SelectTrigger>
              <SelectContent>
                {classeSelectionnee?.eleves.map((eleve) => (
                  <SelectItem key={eleve.id} value={eleve.id}>
                    {eleve.prenom} {eleve.nom}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Appréciation */}
          <div className="space-y-2">
            <Label htmlFor="appreciation">Appréciation *</Label>
            <Select
              value={formData.appreciation}
              onValueChange={(value) =>
                setFormData({ ...formData, appreciation: value as typeof APPRECIATIONS[number] })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Sélectionnez une appréciation" />
              </SelectTrigger>
              <SelectContent>
                {APPRECIATIONS.map((app) => (
                  <SelectItem key={app} value={app}>
                    {app}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Commentaire */}
          <div className="space-y-2">
            <Label htmlFor="commentaire">Commentaire du professeur *</Label>
            <Textarea
              id="commentaire"
              placeholder="Décrivez le travail de l'élève, ses progrès, les points à améliorer..."
              value={formData.commentaire}
              onChange={(e) => setFormData({ ...formData, commentaire: e.target.value })}
              required
              rows={4}
            />
          </div>

          {/* Buttons */}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Enregistrement...' : 'Enregistrer'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
