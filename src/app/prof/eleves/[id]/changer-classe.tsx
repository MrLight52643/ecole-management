'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { changerClasseEleve } from '@/lib/actions/professeur';
import { useRouter } from 'next/navigation';
import { ArrowRightLeft } from 'lucide-react';

type Classe = {
  id: string;
  nom: string;
  niveau?: string | null;
  description?: string | null;
};

interface ChangerClasseProps {
  eleveId: string;
  classeActuelleId: string | null | undefined;
  classeActuelleNom: string;
  toutesClasses: Classe[];
}

export default function ChangerClasse({
  eleveId,
  classeActuelleId,
  classeActuelleNom,
  toutesClasses,
}: ChangerClasseProps) {
  const [nouvelleClasseId, setNouvelleClasseId] = useState<string>(classeActuelleId || '');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleChangerClasse = async () => {
    if (!nouvelleClasseId || nouvelleClasseId === classeActuelleId) {
      toast.error('Veuillez sélectionner une classe différente');
      return;
    }

    setLoading(true);
    try {
      const result = await changerClasseEleve(eleveId, nouvelleClasseId);

      if (result.success) {
        toast.success('Classe modifiée avec succès');

        // Rediriger vers la liste des élèves après 1 seconde
        setTimeout(() => {
          router.push('/prof/eleves');
          router.refresh();
        }, 1000);
      } else {
        toast.error(result.error || 'Erreur lors du changement de classe');
        setLoading(false);
      }
    } catch (error) {
      toast.error('Une erreur inattendue est survenue');
      setLoading(false);
    }
  };

  const classeSelectionnee = toutesClasses.find((c) => c.id === nouvelleClasseId);

  return (
    <Card className="border-blue-200 bg-blue-50/30">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-blue-900">
          <ArrowRightLeft className="h-5 w-5" />
          Changer de Classe
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label className="text-blue-900">Classe actuelle</Label>
          <p className="font-semibold text-blue-700 mt-1">{classeActuelleNom}</p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="nouvelle-classe" className="text-blue-900">
            Nouvelle classe
          </Label>
          <Select value={nouvelleClasseId} onValueChange={setNouvelleClasseId} disabled={loading}>
            <SelectTrigger id="nouvelle-classe">
              <SelectValue placeholder="Sélectionner une classe" />
            </SelectTrigger>
            <SelectContent>
              {toutesClasses.map((classe) => (
                <SelectItem key={classe.id} value={classe.id}>
                  {classe.nom}
                  {classe.niveau && ` - ${classe.niveau}`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {nouvelleClasseId && nouvelleClasseId !== classeActuelleId && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
            <p className="text-sm text-yellow-800">
              ⚠️ <strong>Attention :</strong> Si vous n'enseignez pas dans la classe{' '}
              <strong>{classeSelectionnee?.nom}</strong>, cet élève disparaîtra de votre liste
              après le changement.
            </p>
          </div>
        )}

        <Button
          onClick={handleChangerClasse}
          disabled={loading || !nouvelleClasseId || nouvelleClasseId === classeActuelleId}
          className="w-full bg-blue-600 hover:bg-blue-700"
        >
          {loading ? 'Changement en cours...' : 'Confirmer le changement'}
        </Button>
      </CardContent>
    </Card>
  );
}
