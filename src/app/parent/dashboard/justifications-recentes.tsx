import { getMesJustifications } from '@/lib/actions/parent';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { FileText, Clock, CheckCircle, XCircle, ChevronRight } from 'lucide-react';

const statutConfig = {
  en_attente: { label: 'En attente', color: 'bg-orange-100 text-orange-800', icon: Clock },
  valide: { label: 'Validée', color: 'bg-green-100 text-green-800', icon: CheckCircle },
  refuse: { label: 'Refusée', color: 'bg-red-100 text-red-800', icon: XCircle },
};

export default async function JustificationsRecentes() {
  const result = await getMesJustifications();

  if (!result.success || !result.data) {
    return null;
  }

  const justifications = result.data;
  const enAttente = justifications.filter((j: any) => j.statut === 'en_attente').length;
  const recentes = justifications.slice(0, 3);

  if (justifications.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-lg flex items-center gap-2">
          <FileText className="h-5 w-5 text-blue-600" />
          Justifications
        </CardTitle>
        {enAttente > 0 && (
          <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200">
            {enAttente} en attente
          </Badge>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Liste des justifications récentes */}
        {recentes.map((j: any) => {
          const config = statutConfig[j.statut as keyof typeof statutConfig];
          const Icon = config.icon;
          const eleveNom = j.eleve ? `${j.eleve.prenom} ${j.eleve.nom}` : 'Élève';
          const presenceDate = j.presence?.date
            ? new Date(j.presence.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
            : '';

          return (
            <div key={j.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50">
              <div className={`p-1.5 rounded-full ${config.color}`}>
                <Icon className="h-3.5 w-3.5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{eleveNom}</p>
                <p className="text-xs text-gray-500">{presenceDate} - {j.motif?.substring(0, 30)}...</p>
              </div>
              <Badge variant="outline" className={config.color}>
                {config.label}
              </Badge>
            </div>
          );
        })}

        {/* Lien voir tout */}
        <Link href="/parent/justifications" className="block">
          <Button variant="ghost" size="sm" className="w-full text-blue-600 hover:text-blue-700 hover:bg-blue-50">
            Voir toutes les justifications
            <ChevronRight className="h-4 w-4 ml-1" />
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
}
