import { getToutesLesEvaluations } from '@/lib/actions/evaluations-arabe';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

const APPRECIATION_COLORS = {
  'Excellent': 'bg-green-100 text-green-800',
  'Très bien': 'bg-blue-100 text-blue-800',
  'Bien': 'bg-cyan-100 text-cyan-800',
  'Assez bien': 'bg-yellow-100 text-yellow-800',
  'Passable': 'bg-orange-100 text-orange-800',
  'Insuffisant': 'bg-red-100 text-red-800',
  'Absent': 'bg-gray-100 text-gray-800',
};

export default async function EvaluationsListe() {
  const result = await getToutesLesEvaluations();
  const evaluations = result.success ? result.data || [] : [];

  if (evaluations.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <p>Aucune évaluation enregistrée pour le moment</p>
      </div>
    );
  }

  return (
    <div className="rounded-md border overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Élève</TableHead>
            <TableHead>Classe</TableHead>
            <TableHead>Appréciation</TableHead>
            <TableHead>Commentaire</TableHead>
            <TableHead>Professeur</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {evaluations.map((evaluation: any) => (
            <TableRow key={evaluation.id}>
              <TableCell>
                {new Date(evaluation.date_evaluation).toLocaleDateString('fr-FR')}
              </TableCell>
              <TableCell className="font-medium">
                {evaluation.eleve?.prenom} {evaluation.eleve?.nom}
              </TableCell>
              <TableCell>{evaluation.classe?.nom}</TableCell>
              <TableCell>
                <Badge
                  className={
                    APPRECIATION_COLORS[
                      evaluation.appreciation as keyof typeof APPRECIATION_COLORS
                    ] || 'bg-gray-100 text-gray-800'
                  }
                >
                  {evaluation.appreciation}
                </Badge>
              </TableCell>
              <TableCell className="max-w-xs truncate">
                {evaluation.commentaire}
              </TableCell>
              <TableCell>
                {evaluation.professeur?.prenom} {evaluation.professeur?.nom}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
