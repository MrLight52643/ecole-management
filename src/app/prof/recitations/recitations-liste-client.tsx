'use client';

import { useState, useTransition } from 'react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { BookOpen, Calendar, User, Search } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { getRecitationsClasse, type RecitationAvecDetails } from '@/lib/actions/recitations';
import type { ClasseProfesseur } from '@/lib/actions/professeur-classes';
import { useRouter } from 'next/navigation';

type Props = {
  classes: ClasseProfesseur[];
  initialRecitations: RecitationAvecDetails[];
  initialClasseId: string;
};

const NOTE_CONFIG: Record<string, { label: string; color: string }> = {
  a_refaire: { label: 'À refaire', color: 'bg-red-100 text-red-800 border-red-300' },
  assez_bien: { label: 'Assez bien', color: 'bg-orange-100 text-orange-800 border-orange-300' },
  bien: { label: 'Bien', color: 'bg-yellow-100 text-yellow-800 border-yellow-300' },
  tres_bien: { label: 'Très bien', color: 'bg-blue-100 text-blue-800 border-blue-300' },
  excellent: { label: 'Excellent', color: 'bg-green-100 text-green-800 border-green-300' },
};

export default function RecitationsListeClient({ classes, initialRecitations, initialClasseId }: Props) {
  const [classeId, setClasseId] = useState(initialClasseId);
  const [recitations, setRecitations] = useState(initialRecitations);
  const [searchQuery, setSearchQuery] = useState('');
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const handleClasseChange = async (value: string) => {
    setClasseId(value);
    setSearchQuery(''); // Reset search when changing class

    startTransition(async () => {
      const result = await getRecitationsClasse(value);
      if (result.success && result.data) {
        setRecitations(result.data);
      }
      router.refresh(); // Rafraîchir les données serveur
    });
  };

  // Filtrer les récitations selon la recherche
  const filteredRecitations = recitations.filter((recitation) => {
    if (!searchQuery) return true;

    const query = searchQuery.toLowerCase();
    const eleveNom = `${recitation.eleve?.prenom || ''} ${recitation.eleve?.nom || ''}`.toLowerCase();
    const sourate = `${recitation.sourate_debut_nom} ${recitation.sourate_fin_nom}`.toLowerCase();

    return eleveNom.includes(query) || sourate.includes(query);
  });

  if (recitations.length === 0) {
    return (
      <div className="space-y-4">
        {/* Sélecteur de classe */}
        {classes.length > 1 && (
          <div className="flex items-center gap-3">
            <label htmlFor="classe-select" className="text-sm font-medium">
              Classe :
            </label>
            <Select value={classeId} onValueChange={handleClasseChange} disabled={isPending}>
              <SelectTrigger id="classe-select" className="w-[250px]">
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
          <BookOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Aucune récitation enregistrée
          </h3>
          <p className="text-gray-600">
            Commencez à noter les récitations de vos élèves
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Sélecteur de classe et barre de recherche */}
      <div className="space-y-3">
        {/* Sélecteur de classe */}
        {classes.length > 1 && (
          <div className="flex items-center gap-3">
            <label htmlFor="classe-select" className="text-sm font-medium">
              Classe :
            </label>
            <Select value={classeId} onValueChange={handleClasseChange} disabled={isPending}>
              <SelectTrigger id="classe-select" className="w-[250px]">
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

        {/* Barre de recherche */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Rechercher un élève ou une sourate..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
              disabled={isPending}
            />
          </div>
          <div className="text-sm text-muted-foreground whitespace-nowrap">
            {filteredRecitations.length} résultat{filteredRecitations.length > 1 ? 's' : ''}
          </div>
          {searchQuery && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSearchQuery('')}
            >
              Réinitialiser
            </Button>
          )}
        </div>
      </div>

      {/* Tableau */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Élève</TableHead>
              <TableHead>Sourate</TableHead>
              <TableHead>Versets</TableHead>
              <TableHead>Note</TableHead>
              <TableHead>Remarque</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRecitations.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  {searchQuery ? 'Aucune récitation trouvée' : 'Aucune récitation enregistrée'}
                </TableCell>
              </TableRow>
            ) : (
              filteredRecitations.map((recitation) => {
                const noteConfig = NOTE_CONFIG[recitation.note];
                return (
                  <TableRow key={recitation.id}>
                  <TableCell>
                    <div className="flex items-center gap-2 text-sm">
                      <Calendar className="h-4 w-4 text-gray-400" />
                      {new Date(recitation.date_recitation).toLocaleDateString('fr-FR', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4 text-gray-400" />
                      <span className="font-medium">
                        {recitation.eleve?.prenom} {recitation.eleve?.nom}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <BookOpen className="h-4 w-4 text-gray-400" />
                      <div className="text-sm">
                        {recitation.sourate_debut_numero === recitation.sourate_fin_numero ? (
                          // Une seule sourate
                          <span>
                            {recitation.sourate_debut_numero}. {recitation.sourate_debut_nom}
                          </span>
                        ) : (
                          // Plusieurs sourates
                          <span>
                            {recitation.sourate_debut_numero}. {recitation.sourate_debut_nom} → {recitation.sourate_fin_numero}. {recitation.sourate_fin_nom}
                          </span>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    {recitation.sourate_debut_numero === recitation.sourate_fin_numero ? (
                      // Une seule sourate : afficher versets début-fin
                      <Badge variant="outline" className="font-mono">
                        v.{recitation.verset_debut}-{recitation.verset_fin}
                      </Badge>
                    ) : (
                      // Plusieurs sourates : afficher plage complète
                      <Badge variant="outline" className="font-mono text-xs">
                        v.{recitation.verset_debut} → v.{recitation.verset_fin}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge className={noteConfig.color}>
                      {noteConfig.label}
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-xs">
                    <p className="text-sm text-gray-600 truncate">
                      {recitation.remarque || '-'}
                    </p>
                  </TableCell>
                </TableRow>
              );
            })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
