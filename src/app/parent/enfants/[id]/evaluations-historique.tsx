'use client';

import { useState, useEffect } from 'react';
import { FileText, Calendar, MessageSquare } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { getEvaluationsEleve } from '@/lib/actions/evaluations-arabe';

type Props = {
  eleveId: string;
};

const APPRECIATION_CONFIG: Record<
  string,
  { label: string; color: string; icon: string }
> = {
  Excellent: {
    label: 'Excellent',
    color: 'bg-green-100 text-green-800 border-green-300',
    icon: '🌟',
  },
  'Très bien': {
    label: 'Très bien',
    color: 'bg-blue-100 text-blue-800 border-blue-300',
    icon: '⭐',
  },
  Bien: {
    label: 'Bien',
    color: 'bg-cyan-100 text-cyan-800 border-cyan-300',
    icon: '✨',
  },
  'Assez bien': {
    label: 'Assez bien',
    color: 'bg-yellow-100 text-yellow-800 border-yellow-300',
    icon: '👍',
  },
  Passable: {
    label: 'Passable',
    color: 'bg-orange-100 text-orange-800 border-orange-300',
    icon: '🙂',
  },
  Insuffisant: {
    label: 'Insuffisant',
    color: 'bg-red-100 text-red-800 border-red-300',
    icon: '❌',
  },
  Absent: {
    label: 'Absent',
    color: 'bg-gray-100 text-gray-800 border-gray-300',
    icon: '⚠️',
  },
};

export default function EvaluationsHistorique({ eleveId }: Props) {
  const [evaluations, setEvaluations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function chargerEvaluations() {
      setLoading(true);
      const result = await getEvaluationsEleve(eleveId);
      setLoading(false);

      if (!result.success) {
        setError(result.error || 'Erreur de chargement');
        return;
      }

      // Limiter à 10 dernières évaluations
      setEvaluations((result.data || []).slice(0, 10));
    }

    chargerEvaluations();
  }, [eleveId]);

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Évaluations Arabe
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-500">Chargement...</p>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Évaluations Arabe
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-red-600">{error}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="h-5 w-5" />
          Évaluations Arabe
        </CardTitle>
        <CardDescription>Historique des évaluations et progression</CardDescription>
      </CardHeader>
      <CardContent>
        {evaluations.length === 0 ? (
          <div className="text-center py-8">
            <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-600">Aucune évaluation enregistrée</p>
          </div>
        ) : (
          <div className="space-y-4">
            {evaluations.map((evaluation, index) => {
              const appConfig = APPRECIATION_CONFIG[evaluation.appreciation] || {
                label: evaluation.appreciation,
                color: 'bg-gray-100 text-gray-800',
                icon: '📝',
              };

              return (
                <div key={evaluation.id}>
                  {index > 0 && <Separator className="my-4" />}

                  <div className="space-y-3">
                    {/* Date et Appréciation */}
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Calendar className="h-4 w-4" />
                        {new Date(evaluation.date_evaluation).toLocaleDateString('fr-FR', {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        })}
                      </div>
                      <Badge className={`${appConfig.color} flex items-center gap-1`}>
                        <span>{appConfig.icon}</span>
                        <span>{appConfig.label}</span>
                      </Badge>
                    </div>

                    {/* Commentaire professeur */}
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                      <div className="flex items-start gap-2">
                        <MessageSquare className="h-4 w-4 text-blue-600 mt-0.5 flex-shrink-0" />
                        <div className="flex-1">
                          <p className="text-xs font-medium text-blue-900 mb-1">
                            Commentaire du professeur
                          </p>
                          <p className="text-sm text-blue-800 break-words">{evaluation.commentaire}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {evaluations.length > 0 && (
          <p className="text-xs text-gray-500 text-center mt-6">
            Affichage des {evaluations.length} dernières évaluations
          </p>
        )}
      </CardContent>
    </Card>
  );
}
