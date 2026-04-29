'use client';

import { useState, useTransition } from 'react';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { getSoldesClasse, type SoldeAvecEleve } from '@/lib/actions/comportement';
import type { ClasseProfesseur } from '@/lib/actions/professeur-classes';
import { useRouter } from 'next/navigation';

type Props = {
  classes: ClasseProfesseur[];
  initialSoldes: SoldeAvecEleve[];
  initialClasseId: string;
};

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

export default function SoldesClasseClient({ classes, initialSoldes, initialClasseId }: Props) {
  const [classeId, setClasseId] = useState(initialClasseId);
  const [soldes, setSoldes] = useState(initialSoldes);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const handleClasseChange = async (value: string) => {
    setClasseId(value);

    startTransition(async () => {
      const result = await getSoldesClasse(value);
      if (result.success && result.data) {
        setSoldes(result.data);
      }
      router.refresh(); // Rafraîchir les données serveur
    });
  };

  if (soldes.length === 0) {
    return (
      <div className="space-y-4">
        {/* Sélecteur de classe */}
        {classes.length > 1 && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
            <label htmlFor="classe-select" className="text-sm font-medium">
              Classe :
            </label>
            <Select value={classeId} onValueChange={handleClasseChange} disabled={isPending}>
              <SelectTrigger id="classe-select" className="w-full sm:w-[250px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {classes.map((classe) => (
                  <SelectItem key={classe.id} value={classe.id}>
                    {classe.nom} {classe.niveau && `- ${classe.niveau}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="text-center py-12">
          <User className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Aucun élève dans cette classe
          </h3>
          <p className="text-gray-600">
            Les soldes de points apparaîtront ici
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Sélecteur de classe */}
      {classes.length > 1 && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
          <label htmlFor="classe-select" className="text-sm font-medium">
            Classe :
          </label>
          <Select value={classeId} onValueChange={handleClasseChange} disabled={isPending}>
            <SelectTrigger id="classe-select" className="w-full sm:w-[250px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {classes.map((classe) => (
                <SelectItem key={classe.id} value={classe.id}>
                  {classe.nom} {classe.niveau && `- ${classe.niveau}`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {isPending && <span className="text-sm text-gray-500">Chargement...</span>}
        </div>
      )}

      {/* Tableau */}
      <div className="rounded-xl border border-[#e5e7eb] overflow-hidden bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="min-w-[120px]">Élève</TableHead>
              <TableHead className="min-w-[80px]">Solde actuel</TableHead>
              <TableHead className="hidden md:table-cell">Progression</TableHead>
              <TableHead className="hidden sm:table-cell">Total déduit</TableHead>
              <TableHead className="min-w-[100px]">État</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {soldes.map((solde) => (
              <TableRow key={solde.eleve_id}>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-gray-400" />
                    <span className="font-medium">
                      {solde.eleve?.prenom} {solde.eleve?.nom}
                    </span>
                  </div>
                </TableCell>
                <TableCell>
                  {getSoldeBadge(solde.points_actuels)}
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  <div className="w-32">
                    <Progress
                      value={solde.points_actuels}
                      className="h-2"
                    />
                  </div>
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  <div className="flex items-center gap-1 text-gray-600">
                    <TrendingDown className="h-4 w-4 text-red-500" />
                    <span className="text-sm">{solde.total_deduit} pts</span>
                  </div>
                </TableCell>
                <TableCell>
                  {solde.points_actuels >= 90 && (
                    <Badge variant="outline" className="bg-green-50 text-green-700">
                      Excellent
                    </Badge>
                  )}
                  {solde.points_actuels >= 80 && solde.points_actuels < 90 && (
                    <Badge variant="outline" className="bg-blue-50 text-blue-700">
                      Bon
                    </Badge>
                  )}
                  {solde.points_actuels >= 60 && solde.points_actuels < 80 && (
                    <Badge variant="outline" className="bg-yellow-50 text-yellow-700">
                      À surveiller
                    </Badge>
                  )}
                  {solde.points_actuels >= 40 && solde.points_actuels < 60 && (
                    <Badge variant="outline" className="bg-orange-50 text-orange-700">
                      Alerte
                    </Badge>
                  )}
                  {solde.points_actuels < 40 && (
                    <Badge variant="outline" className="bg-red-50 text-red-700">
                      Critique
                    </Badge>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Légende */}
      <div className="bg-gray-50 rounded-lg p-4">
        <h4 className="text-sm font-medium text-gray-900 mb-3">Légende des seuils</h4>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-green-500"></div>
            <span>90-100 : Excellent</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-blue-500"></div>
            <span>80-89 : Bon</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
            <span>60-79 : À surveiller</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-orange-500"></div>
            <span>40-59 : Alerte</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-red-500"></div>
            <span>0-39 : Critique</span>
          </div>
        </div>
      </div>
    </div>
  );
}
