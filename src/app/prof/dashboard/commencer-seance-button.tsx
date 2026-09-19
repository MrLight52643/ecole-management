'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Play, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

type ClasseOption = { id: string; nom: string };

// L'appel lance via ce bouton enchaine sur la seance de recitation une fois valide
export function CommencerSeanceButton({ classes }: { classes: ClasseOption[] }) {
  const router = useRouter();
  const [choixOuvert, setChoixOuvert] = useState(false);

  const allerAppel = (classeId: string) => {
    router.push(`/prof/appel/${classeId}?suite=recitation`);
  };

  const commencer = () => {
    if (classes.length === 1) {
      allerAppel(classes[0].id);
      return;
    }
    setChoixOuvert((ouvert) => !ouvert);
  };

  return (
    <Card className="border-green-200 bg-green-50 dark:bg-green-900/10 dark:border-green-900">
      <CardContent className="p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
          <div>
            <p className="font-semibold text-green-900 dark:text-green-300">Séance du jour</p>
            <p className="text-sm text-green-800 dark:text-green-400">
              Appel, puis récitations dans la foulée
            </p>
          </div>
          <Button onClick={commencer} size="lg" className="bg-green-600 hover:bg-green-700">
            <Play className="h-4 w-4 mr-2" />
            Commencer la séance
          </Button>
        </div>

        {choixOuvert && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
            {classes.map((classe) => (
              <Button
                key={classe.id}
                variant="outline"
                className="justify-start bg-white dark:bg-gray-950"
                onClick={() => allerAppel(classe.id)}
              >
                <Users className="h-4 w-4 mr-2 flex-shrink-0" />
                <span className="truncate">{classe.nom}</span>
              </Button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
