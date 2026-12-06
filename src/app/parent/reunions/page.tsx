import { getReunionsParent, getReunionsEnDirect } from '@/lib/actions/reunions';
import { RondDirect } from '@/components/reunions/point-direct';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ExternalLink, Video } from 'lucide-react';
import Link from 'next/link';

export default async function ParentReunionsPage() {
  const [result, enDirect] = await Promise.all([getReunionsParent(), getReunionsEnDirect()]);
  const reunions = result.data || [];

  return (
    <div className="container mx-auto py-6 px-4 max-w-4xl space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Video className="h-7 w-7" />
          Réunions
        </h1>
        <p className="text-muted-foreground mt-1">
          Rejoignez les réunions en ligne proposées par les professeurs
        </p>
      </div>

      {reunions.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Video className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600">Aucune réunion en cours</p>
            <p className="text-sm text-gray-500 mt-1">
              Les réunions proposées par les professeurs apparaîtront ici
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {reunions.map((reunion) => (
            <Card key={reunion.id}>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2">
                  {reunion.titre}
                  {reunion.classe?.nom && <Badge variant="secondary">{reunion.classe.nom}</Badge>}
                  {enDirect.includes(reunion.id) && (
                    <Badge variant="outline" className="gap-1.5 border-red-200 bg-red-50 text-red-700">
                      <RondDirect />
                      En direct
                    </Badge>
                  )}
                </CardTitle>
                <CardDescription>
                  {reunion.professeur && `${reunion.professeur.prenom} ${reunion.professeur.nom}`}
                  {reunion.enfants?.length > 0 && ` · ${reunion.enfants.join(', ')}`}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {reunion.mode === 'integre' ? (
                  <Link href={`/parent/reunions/${reunion.id}/appel`} target="_blank">
                    <Button className="w-full sm:w-auto">
                      <Video className="h-4 w-4 mr-2" />
                      Rejoindre l&apos;appel
                    </Button>
                  </Link>
                ) : (
                  <a href={reunion.url!} target="_blank" rel="noopener noreferrer">
                    <Button className="w-full sm:w-auto">
                      <ExternalLink className="h-4 w-4 mr-2" />
                      Rejoindre la réunion
                    </Button>
                  </a>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
