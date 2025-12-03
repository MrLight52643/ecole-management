import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { User, TrendingDown } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { getClassesProfesseur } from '@/lib/actions/professeur-classes';
import { getSoldesClasse } from '@/lib/actions/comportement';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import SoldesClasseClient from './soldes-classe-client';

// Fonction helper badge couleur selon solde
const getSoldeBadge = (points: number) => {
  if (points >= 90) {
    return <Badge className="bg-green-100 text-green-800 border-green-300">{points} pts</Badge>;
  }
  if (points >= 80) {
    return <Badge className="bg-blue-100 text-blue-800 border-blue-300">{points} pts</Badge>;
  }
  if (points >= 60) {
    return <Badge className="bg-yellow-100 text-yellow-800 border-yellow-300">{points} pts</Badge>;
  }
  if (points >= 40) {
    return <Badge className="bg-orange-100 text-orange-800 border-orange-300">{points} pts</Badge>;
  }
  return <Badge className="bg-red-100 text-red-800 border-red-300">{points} pts</Badge>;
};

export default async function SoldesClasseListe() {
  // Charger les classes du professeur
  const classesResult = await getClassesProfesseur();

  if (!classesResult.success || !classesResult.data || classesResult.data.length === 0) {
    return (
      <div className="text-center py-12">
        <User className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-gray-900 mb-2">
          Aucune classe affectée
        </h3>
        <p className="text-gray-600">
          Vous devez être affecté à une classe pour voir les soldes
        </p>
      </div>
    );
  }

  const classes = classesResult.data;

  // Par défaut, charger la première classe
  const premiereClasse = classes[0];
  const soldesResult = await getSoldesClasse(premiereClasse.id);
  const soldes = soldesResult.success && soldesResult.data ? soldesResult.data : [];

  return <SoldesClasseClient classes={classes} initialSoldes={soldes} initialClasseId={premiereClasse.id} />;
}
