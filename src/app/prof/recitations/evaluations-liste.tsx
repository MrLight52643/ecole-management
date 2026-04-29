'use client';

import { useState, useEffect } from 'react';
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Calendar, User } from 'lucide-react';

const APPRECIATION_COLORS = {
  'Excellent': 'bg-green-100 text-green-800',
  'Très bien': 'bg-blue-100 text-blue-800',
  'Bien': 'bg-cyan-100 text-cyan-800',
  'Assez bien': 'bg-yellow-100 text-yellow-800',
  'Passable': 'bg-orange-100 text-orange-800',
  'Insuffisant': 'bg-red-100 text-red-800',
  'Absent': 'bg-gray-100 text-gray-800',
};

export default function EvaluationsListe() {
  const [evaluations, setEvaluations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // État pour le dialog de commentaire
  const [commentaireDialogOpen, setCommentaireDialogOpen] = useState(false);
  const [commentaireDialogContent, setCommentaireDialogContent] = useState<{
    eleve: string;
    date: string;
    commentaire: string;
  } | null>(null);

  useEffect(() => {
    async function chargerEvaluations() {
      const result = await getToutesLesEvaluations();
      setEvaluations(result.success ? result.data || [] : []);
      setLoading(false);
    }
    chargerEvaluations();
  }, []);

  // Ouvrir le dialog de commentaire
  const openCommentaireDialog = (eleve: string, date: string, commentaire: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCommentaireDialogContent({ eleve, date, commentaire });
    setCommentaireDialogOpen(true);
  };

  if (loading) {
    return (
      <div className="text-center py-8 text-gray-500">
        <p>Chargement des évaluations...</p>
      </div>
    );
  }

  if (evaluations.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <p>Aucune évaluation enregistrée pour le moment</p>
      </div>
    );
  }

  return (
    <>
      <div className="rounded-xl border border-[#e5e7eb] overflow-hidden bg-white">
        <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="min-w-[80px]">Date</TableHead>
            <TableHead className="min-w-[120px]">Élève</TableHead>
            <TableHead className="hidden sm:table-cell">Classe</TableHead>
            <TableHead className="min-w-[100px]">Appréciation</TableHead>
            <TableHead className="min-w-[80px]">Commentaire</TableHead>
            <TableHead className="hidden lg:table-cell">Professeur</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {evaluations.map((evaluation: any) => (
            <TableRow key={evaluation.id}>
              <TableCell className="text-sm">
                {new Date(evaluation.date_evaluation).toLocaleDateString('fr-FR', {
                  day: '2-digit',
                  month: 'short',
                })}
              </TableCell>
              <TableCell className="font-medium">
                {evaluation.eleve?.prenom} {evaluation.eleve?.nom}
              </TableCell>
              <TableCell className="hidden sm:table-cell">{evaluation.classe?.nom}</TableCell>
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
              <TableCell className="max-w-[120px] md:max-w-xs">
                {evaluation.commentaire ? (
                  <button
                    onClick={(e) => openCommentaireDialog(
                      `${evaluation.eleve?.prenom} ${evaluation.eleve?.nom}`,
                      new Date(evaluation.date_evaluation).toLocaleDateString('fr-FR', {
                        day: '2-digit',
                        month: 'long',
                        year: 'numeric',
                      }),
                      evaluation.commentaire,
                      e
                    )}
                    className="text-xs md:text-sm text-gray-600 truncate hover:text-blue-600 hover:underline text-left w-full cursor-pointer block"
                    title="Cliquez pour voir le commentaire complet"
                  >
                    {evaluation.commentaire}
                  </button>
                ) : (
                  <p className="text-xs md:text-sm text-gray-600">-</p>
                )}
              </TableCell>
              <TableCell className="hidden lg:table-cell">
                {evaluation.professeur?.prenom} {evaluation.professeur?.nom}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        </Table>
      </div>

      {/* Dialog pour afficher le commentaire complet */}
      <Dialog open={commentaireDialogOpen} onOpenChange={setCommentaireDialogOpen}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Commentaire complet</DialogTitle>
        </DialogHeader>
        {commentaireDialogContent && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-sm text-gray-600">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4" />
                <span className="font-medium">{commentaireDialogContent.eleve}</span>
              </div>
              <span className="hidden sm:inline">•</span>
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                <span>{commentaireDialogContent.date}</span>
              </div>
            </div>
            <div className="border-t pt-4">
              <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                {commentaireDialogContent.commentaire}
              </p>
            </div>
          </div>
        )}
      </DialogContent>
      </Dialog>
    </>
  );
}
