'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Plus } from 'lucide-react';
import { createInscription } from '@/lib/actions/inscriptions';
import { useToast } from '@/hooks/use-toast';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

type Classe = {
  id: string;
  nom: string;
  niveau: string | null;
};

type Props = {
  classes?: Classe[];
  organisationType?: 'coran' | 'arabe' | null;
};

export function CreerInscriptionModal({ classes = [], organisationType = null }: Props) {
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    nom: '',
    prenom: '',
    date_naissance: '',
    sexe: 'M' as 'M' | 'F',
    nom_tuteur: '',
    prenom_tuteur: '',
    email_tuteur: '',
    telephone_tuteur: '',
    telephone_maman: '',
    telephone_tuteur_2: '',
    adresse: '',
    ville: '',
    code_postal: '',
    formule_inscription: '',
    allergies: '',
    handicap: '',
    classe_id: '',
  });

  // Filtrer les formules selon le type d'organisation
  const getFormules = () => {
    if (organisationType === 'coran') {
      return [
        { value: 'Coran Homme', label: 'Coran Homme' },
        { value: 'Coran Femme', label: 'Coran Femme' },
        { value: 'Coran Enfant', label: 'Coran Enfant' },
      ];
    }
    if (organisationType === 'arabe') {
      return [{ value: 'Arabe', label: 'Arabe' }];
    }
    // Par défaut, afficher toutes les formules
    return [
      { value: 'Coran Homme', label: 'Coran Homme' },
      { value: 'Coran Femme', label: 'Coran Femme' },
      { value: 'Coran Enfant', label: 'Coran Enfant' },
      { value: 'Arabe', label: 'Arabe' },
    ];
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const result = await createInscription(formData);

      if (result.success) {
        toast({
          title: 'Inscription créée',
          description: `L'inscription de ${formData.prenom} ${formData.nom} a été créée avec succès.`,
        });
        setOpen(false);
        setFormData({
          nom: '',
          prenom: '',
          date_naissance: '',
          sexe: 'M',
          nom_tuteur: '',
          prenom_tuteur: '',
          email_tuteur: '',
          telephone_tuteur: '',
          telephone_maman: '',
          telephone_tuteur_2: '',
          adresse: '',
          ville: '',
          code_postal: '',
          formule_inscription: '',
          allergies: '',
          handicap: '',
          classe_id: '',
        });
        router.refresh();
      } else {
        toast({
          title: 'Erreur',
          description: result.error,
          variant: 'destructive',
        });
      }
    } catch (error) {
      toast({
        title: 'Erreur',
        description: "Une erreur est survenue lors de la création de l'inscription.",
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Nouvelle Inscription
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Créer une nouvelle inscription</DialogTitle>
          <DialogDescription>
            Enregistrez une inscription directement depuis l'interface admin.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Informations Élève */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Informations de l'élève</h3>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="nom">
                  Nom <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="nom"
                  value={formData.nom}
                  onChange={(e) => setFormData({ ...formData, nom: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="prenom">
                  Prénom <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="prenom"
                  value={formData.prenom}
                  onChange={(e) => setFormData({ ...formData, prenom: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="date_naissance">
                  Date de naissance <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="date_naissance"
                  type="date"
                  value={formData.date_naissance}
                  onChange={(e) => setFormData({ ...formData, date_naissance: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="sexe">
                  Sexe <span className="text-red-500">*</span>
                </Label>
                <select
                  id="sexe"
                  value={formData.sexe}
                  onChange={(e) =>
                    setFormData({ ...formData, sexe: e.target.value as 'M' | 'F' })
                  }
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
                  required
                >
                  <option value="M">Garçon</option>
                  <option value="F">Fille</option>
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="formule_inscription">
                  Formule souhaitée <span className="text-red-500">*</span>
                </Label>
                <Select
                  value={formData.formule_inscription}
                  onValueChange={(value) => setFormData({ ...formData, formule_inscription: value })}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner une formule" />
                  </SelectTrigger>
                  <SelectContent>
                    {getFormules().map((formule) => (
                      <SelectItem key={formule.value} value={formule.value}>
                        {formule.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="classe_id">
                  Classe / Groupe (optionnel)
                </Label>
                <Select
                  value={formData.classe_id || 'none'}
                  onValueChange={(value) => setFormData({ ...formData, classe_id: value === 'none' ? '' : value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Aucune classe assignée" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Aucune classe</SelectItem>
                    {classes.map((classe) => (
                      <SelectItem key={classe.id} value={classe.id}>
                        {classe.nom} {classe.niveau && `(${classe.niveau})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-gray-500">
                  Vous pouvez assigner directement l'élève à une classe lors de la validation
                </p>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="allergies">Allergies</Label>
                <Textarea
                  id="allergies"
                  value={formData.allergies}
                  onChange={(e) => setFormData({ ...formData, allergies: e.target.value })}
                  placeholder="Précisez les allergies..."
                  rows={2}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="handicap">Handicap ou besoins spéciaux</Label>
                <Textarea
                  id="handicap"
                  value={formData.handicap}
                  onChange={(e) => setFormData({ ...formData, handicap: e.target.value })}
                  placeholder="Précisez les besoins..."
                  rows={2}
                />
              </div>
            </div>
          </div>

          {/* Informations Tuteur */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Informations du tuteur</h3>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="nom_tuteur">
                  Nom <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="nom_tuteur"
                  value={formData.nom_tuteur}
                  onChange={(e) => setFormData({ ...formData, nom_tuteur: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="prenom_tuteur">
                  Prénom <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="prenom_tuteur"
                  value={formData.prenom_tuteur}
                  onChange={(e) => setFormData({ ...formData, prenom_tuteur: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email_tuteur">Email</Label>
                <Input
                  id="email_tuteur"
                  type="email"
                  value={formData.email_tuteur}
                  onChange={(e) => setFormData({ ...formData, email_tuteur: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="telephone_tuteur">
                  Téléphone Principal <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="telephone_tuteur"
                  type="tel"
                  value={formData.telephone_tuteur}
                  onChange={(e) => setFormData({ ...formData, telephone_tuteur: e.target.value })}
                  placeholder="+33612345678"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="telephone_maman">
                  Téléphone Maman <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="telephone_maman"
                  type="tel"
                  value={formData.telephone_maman}
                  onChange={(e) => setFormData({ ...formData, telephone_maman: e.target.value })}
                  placeholder="+33612345678"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="telephone_tuteur_2">Téléphone Secondaire</Label>
                <Input
                  id="telephone_tuteur_2"
                  type="tel"
                  value={formData.telephone_tuteur_2}
                  onChange={(e) =>
                    setFormData({ ...formData, telephone_tuteur_2: e.target.value })
                  }
                  placeholder="+33612345678"
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="adresse">
                  Adresse <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="adresse"
                  value={formData.adresse}
                  onChange={(e) => setFormData({ ...formData, adresse: e.target.value })}
                  placeholder="Adresse complète..."
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="code_postal">Code postal</Label>
                <Input
                  id="code_postal"
                  value={formData.code_postal}
                  onChange={(e) => setFormData({ ...formData, code_postal: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="ville">Ville</Label>
                <Input
                  id="ville"
                  value={formData.ville}
                  onChange={(e) => setFormData({ ...formData, ville: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? 'Création...' : "Créer l'inscription"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
