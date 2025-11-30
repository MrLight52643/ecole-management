'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { createProfesseur, updateProfesseur } from '@/lib/actions/professeurs-admin';
import type { Tables } from '@/types/database.types';

type Professeur = Tables<'professeurs'>;

interface ProfesseurFormProps {
  professeur?: Professeur;
  onSuccess?: () => void;
}

export function ProfesseurForm({ professeur, onSuccess }: ProfesseurFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    nom: professeur?.nom || '',
    prenom: professeur?.prenom || '',
    email: professeur?.email || '',
    telephone: professeur?.telephone || '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.nom.trim()) {
      newErrors.nom = 'Le nom est requis';
    }
    if (!formData.prenom.trim()) {
      newErrors.prenom = 'Le prénom est requis';
    }
    if (!formData.email.trim()) {
      newErrors.email = "L'email est requis";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = "L'email n'est pas valide";
    }
    if (formData.telephone && !/^\d{10}$/.test(formData.telephone.replace(/\s/g, ''))) {
      newErrors.telephone = 'Le téléphone doit contenir 10 chiffres';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setLoading(true);

    try {
      const result = professeur
        ? await updateProfesseur(professeur.id, formData)
        : await createProfesseur(formData);

      if (result.success) {
        toast({
          title: professeur ? 'Professeur modifié' : 'Professeur créé',
          description: result.message,
        });
        router.refresh();
        onSuccess?.();
      } else {
        toast({
          variant: 'destructive',
          title: 'Erreur',
          description: result.error || 'Une erreur est survenue',
        });
      }
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Erreur',
        description: 'Une erreur inattendue est survenue',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="prenom">Prénom *</Label>
          <Input
            id="prenom"
            value={formData.prenom}
            onChange={(e) => setFormData({ ...formData, prenom: e.target.value })}
            placeholder="Ahmed"
            disabled={loading}
          />
          {errors.prenom && (
            <p className="text-sm text-red-600">{errors.prenom}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="nom">Nom *</Label>
          <Input
            id="nom"
            value={formData.nom}
            onChange={(e) => setFormData({ ...formData, nom: e.target.value })}
            placeholder="Benali"
            disabled={loading}
          />
          {errors.nom && (
            <p className="text-sm text-red-600">{errors.nom}</p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="email">Email *</Label>
        <Input
          id="email"
          type="email"
          value={formData.email}
          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
          placeholder="professeur@ecole.com"
          disabled={loading}
        />
        {errors.email && (
          <p className="text-sm text-red-600">{errors.email}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="telephone">Téléphone</Label>
        <Input
          id="telephone"
          type="tel"
          value={formData.telephone}
          onChange={(e) => setFormData({ ...formData, telephone: e.target.value })}
          placeholder="0612345678"
          disabled={loading}
        />
        {errors.telephone && (
          <p className="text-sm text-red-600">{errors.telephone}</p>
        )}
      </div>

      <div className="flex justify-end gap-3 pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => onSuccess?.()}
          disabled={loading}
        >
          Annuler
        </Button>
        <Button type="submit" disabled={loading}>
          {loading ? 'Enregistrement...' : professeur ? 'Modifier' : 'Créer'}
        </Button>
      </div>
    </form>
  );
}
