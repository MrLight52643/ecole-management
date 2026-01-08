'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { useEffect } from 'react';
import { logger } from '@/lib/utils/logger';

type EleveAvecClasse = {
  id: string;
  prenom: string;
  nom: string;
  date_naissance: string;
  formule_inscription: string;
  classe_id: string | null;
  classe: { nom: string; niveau: string | null } | null;
};

type Props = {
  enfant: EleveAvecClasse;
};

export default function EnfantCard({ enfant }: Props) {
  useEffect(() => {
    // Debug: Afficher les données dans la console
    logger.log('🔍 EnfantCard DEBUG:');
    logger.log('  - classe_id:', enfant.classe_id);
    logger.log('  - classe object:', enfant.classe);
    logger.log('  - Toutes les données:', enfant);
  }, [enfant]);

  const age = enfant.date_naissance
    ? Math.floor(
        (new Date().getTime() - new Date(enfant.date_naissance).getTime()) /
          (365.25 * 24 * 60 * 60 * 1000)
      )
    : null;

  // Gérer le cas où classe peut être un tableau
  const classeData = Array.isArray(enfant.classe)
    ? enfant.classe[0]
    : enfant.classe;

  return (
    <Card className="hover:shadow-lg transition-shadow">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <CardTitle className="text-lg">
              {enfant.prenom} {enfant.nom}
            </CardTitle>
            {age !== null && <p className="text-sm text-gray-600">{age} ans</p>}
          </div>
          <Badge
            variant={
              enfant.formule_inscription === 'Coran Homme'
                ? 'default'
                : enfant.formule_inscription === 'Coran Femme'
                ? 'secondary'
                : enfant.formule_inscription === 'Coran Enfant'
                ? 'outline'
                : 'destructive'
            }
          >
            {enfant.formule_inscription}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Classe */}
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-600">Classe :</span>
          <span className="font-medium">
            {classeData?.nom || 'Non affecté'}
          </span>
        </div>

        {classeData?.niveau && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-600">Niveau :</span>
            <span className="font-medium">{classeData.niveau}</span>
          </div>
        )}

        {/* Bouton voir détail */}
        <Link href={`/parent/enfants/${enfant.id}`} className="block">
          <Button variant="outline" size="sm" className="w-full">
            Voir le détail
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
}
