import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { SuiviPoeme } from '@/lib/actions/poemes';
import LecteurPoeme from './lecteur-poeme';
import SuiviElevePoeme from './suivi-eleve-poeme';
import SupprimerPoemeButton from './supprimer-poeme-button';
import AjouterPoemeButton from './ajouter-poeme-button';

// Page d'un poeme (prof et admin) : lecture du PDF et avancement de chaque eleve.
// gerable : l'utilisateur peut modifier et supprimer le poeme (classes : choix possibles).
export default function SuiviPoemeVue({
  suivi,
  retour,
  gerable,
  classesChoix,
  admin = false,
}: {
  suivi: SuiviPoeme;
  retour: string;
  gerable: boolean;
  classesChoix: { id: string; nom: string }[];
  admin?: boolean;
}) {
  const { poeme, classes } = suivi;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href={retour}>
            <ArrowLeft className="h-4 w-4 mr-1" />
            Poèmes
          </Link>
        </Button>
        {gerable && (
          <div className="flex items-center gap-1">
            <AjouterPoemeButton classes={classesChoix} admin={admin} poeme={poeme} />
            <SupprimerPoemeButton poemeId={poeme.id} titre={poeme.titre} retour={retour} />
          </div>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{poeme.titre}</CardTitle>
          <CardDescription>
            {poeme.nb_vers} vers · {poeme.auteur ? `ajouté par ${poeme.auteur}` : "ajouté par l'administration"} ·{' '}
            {poeme.toutes_classes ? 'toutes les classes' : poeme.classes.map((c) => c.nom).join(', ')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <LecteurPoeme poemeId={poeme.id} />
        </CardContent>
      </Card>

      {classes.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-gray-500">Aucune classe concernée</CardContent>
        </Card>
      )}

      {classes.map((classe) => (
        <Card key={classe.id}>
          <CardHeader>
            <CardTitle className="text-lg">{classe.nom}</CardTitle>
            <CardDescription>Touchez un élève pour voir son historique</CardDescription>
          </CardHeader>
          <CardContent>
            {classe.eleves.length === 0 ? (
              <p className="text-sm text-gray-500">Aucun élève</p>
            ) : (
              <ul className="divide-y">
                {classe.eleves.map((eleve) => (
                  <SuiviElevePoeme key={eleve.id} poemeId={poeme.id} nbVers={poeme.nb_vers} eleve={eleve} />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
