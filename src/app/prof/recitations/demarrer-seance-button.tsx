'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Play, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { TypeSeance } from '@/lib/actions/recitations';

type ClasseOption = { id: string; nom: string };

export default function DemarrerSeanceButton({
  classes,
  type = 'recitation',
}: {
  classes: ClasseOption[];
  type?: TypeSeance;
}) {
  const router = useRouter();
  const base = type === 'revision' ? '/prof/revisions' : '/prof/recitations';
  const [choixOuvert, setChoixOuvert] = useState(false);

  if (classes.length === 0) return null;

  const demarrer = () => {
    if (classes.length === 1) {
      router.push(`${base}/seance/${classes[0].id}`);
      return;
    }
    setChoixOuvert((ouvert) => !ouvert);
  };

  return (
    <Card className="border-green-200 bg-green-50 dark:bg-green-900/10 dark:border-green-900">
      <CardContent className="p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
          <div>
            <p className="font-semibold text-green-900 dark:text-green-300">
              {type === 'revision' ? 'Séance de révision' : 'Séance de récitation'}
            </p>
            <p className="text-sm text-green-800 dark:text-green-400">
              Toute la classe en une fois : un élève à l&apos;écran, une note, on passe au suivant
            </p>
          </div>
          <Button onClick={demarrer} size="lg" className="bg-green-600 hover:bg-green-700">
            <Play className="h-4 w-4 mr-2" />
            Démarrer une séance
          </Button>
        </div>

        {choixOuvert && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
            {classes.map((classe) => (
              <Button
                key={classe.id}
                variant="outline"
                className="justify-start bg-white dark:bg-gray-950"
                onClick={() => router.push(`${base}/seance/${classe.id}`)}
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
