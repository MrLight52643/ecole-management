'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Clock, Save } from 'lucide-react';
import { enregistrerHeureArrivee } from '@/lib/actions/sessions-cours';
import { useToast } from '@/hooks/use-toast';

type HeureArriveeInputProps = {
  classeId: string;
  classeNom: string;
  horairePrevuDebut: string;
  horairePrevuFin: string;
};

export function HeureArriveeInput({
  classeId,
  classeNom,
  horairePrevuDebut,
  horairePrevuFin,
}: HeureArriveeInputProps) {
  const { toast } = useToast();
  const [heureArrivee, setHeureArrivee] = useState('');
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);

  // Pré-remplir avec l'heure actuelle au chargement
  useEffect(() => {
    const now = new Date();
    const heureActuelle = now.toTimeString().slice(0, 5); // Format HH:MM
    setHeureArrivee(heureActuelle);
  }, []);

  const handleSave = async () => {
    if (!heureArrivee) {
      toast({
        variant: 'destructive',
        title: 'Erreur',
        description: 'Veuillez saisir une heure d\'arrivée',
      });
      return;
    }

    setLoading(true);

    const result = await enregistrerHeureArrivee({
      classeId,
      heureArrivee,
      horairePrevuDebut,
      horairePrevuFin,
    });

    setLoading(false);

    if (result.success) {
      setSaved(true);
      toast({
        title: 'Heure enregistrée',
        description: `Arrivée à ${heureArrivee} enregistrée avec succès`,
      });
    } else {
      toast({
        variant: 'destructive',
        title: 'Erreur',
        description: result.error || 'Impossible d\'enregistrer l\'heure',
      });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-5 w-5" />
          Heure d'arrivée
        </CardTitle>
        <CardDescription>
          Classe : {classeNom} | Horaire prévu : {horairePrevuDebut} - {horairePrevuFin}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-end gap-3">
          <div className="flex-1">
            <Label htmlFor="heure-arrivee">À quelle heure êtes-vous arrivé(e) ?</Label>
            <Input
              id="heure-arrivee"
              type="time"
              value={heureArrivee}
              onChange={(e) => setHeureArrivee(e.target.value)}
              disabled={saved}
              className="mt-1"
            />
          </div>
          <Button
            onClick={handleSave}
            disabled={loading || saved || !heureArrivee}
            className="shrink-0"
          >
            <Save className="h-4 w-4 mr-2" />
            {saved ? 'Enregistré' : 'Enregistrer'}
          </Button>
        </div>
        {saved && (
          <p className="text-sm text-green-600 mt-2">
            ✓ Heure d'arrivée enregistrée
          </p>
        )}
      </CardContent>
    </Card>
  );
}
