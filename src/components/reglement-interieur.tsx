'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';

export function ReglementInterieur() {
  return (
    <Card className="border-orange-200">
      <CardHeader className="bg-orange-50">
        <CardTitle className="text-lg text-orange-900">
          Règlement intérieur
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[400px] p-6">
          <div className="space-y-4 text-sm">
            {/* Assiduité */}
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">Assiduité</h3>
              <p className="text-gray-700">
                L'élève est tenu d'être présent à tous les cours. Toute absence doit être justifiée et l'enseignant doit être
                prévenu avant le début du cours. Après une absence, l'élève ne sera pas accepté au prochain cours si
                celle-ci n'a pas été justifiée. <span className="font-semibold">Au-delà de 5 absences non justifiées, l'élève se verra exclu définitivement
                de l'établissement.</span>
              </p>
            </div>

            {/* Ponctualité */}
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">Ponctualité</h3>
              <ul className="list-disc list-inside space-y-1 text-gray-700">
                <li>L'élève est tenu d'arriver en classe au plus tard 5 minutes avant le début du cours pour être prêt au
                démarrage de celui-ci</li>
                <li>Les parents devront être à l'heure à chaque cours pour déposer ou récupérer leur enfant. En dehors
                des heures de cours les enfants restent sous la responsabilité des parents</li>
              </ul>
            </div>

            {/* Exigence dans le travail */}
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">Exigence dans le travail à fournir</h3>
              <ul className="list-disc list-inside space-y-1 text-gray-700">
                <li>L'élève est tenu d'apprendre ce qui a été demandé par l'enseignant pour chaque nouvelle séance. En
                cas de non-respect de cette règle, si malgré les recommandations et les sanctions, l'élève persiste à
                ne pas travailler sérieusement, une exclusion définitive pourra être prononcée après rencontre préalable des parents.</li>
                <li>L'élève devra réciter obligatoirement le jour déterminé par l'enseignant</li>
                <li>Des contrôles seront organisés tous les trimestres afin de vérifier l'assiduité des élèves dans le travail et leur avancement. Tout élève refusant d'être interrogé ou se présentant sans avoir travaillé
                s'exposera à une exclusion définitive</li>
              </ul>
            </div>

            {/* Comportement */}
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">Comportement</h3>
              <ul className="list-disc list-inside space-y-1 text-gray-700">
                <li>L'élève devra être muni à chaque cours de ses affaires : Coran, livres, Cahiers, crayons, stylos et
                photocopies transmis par l'enseignant. Les élèves n'ont pas à se partager les affaires.</li>
                <li>Les Coran et cahiers seront notés et devront être séparés des cahiers de cours pris ailleurs.</li>
                <li>L'élève devra avoir obligatoirement un comportement respectueux à l'égard des autres élèves, professeurs et des lieux. Les entrées et sorties des salles et de la mosquée devront se faire sereinement.</li>
                <li>Aucun bavardage ne sera toléré pendant les heures de cours</li>
                <li>Les téléphones portables sont interdits et seront mis dans un panier juste avant le cours</li>
                <li>L'élève devra prendre place à l'endroit indiqué par l'enseignant et être assis de façon convenable et
                respectueux de l'éthique musulmane. Il devra être habillé de manière descente (qamis, foulard)</li>
                <li><span className="font-semibold">L'utilisation des téléphones portable durant le cours est interdite.</span> Tout élève en faisant usage pendant le cours sans autorisation préalable de l'enseignant pour un cas d'urgence sera immédiatement
                exclu du cours</li>
              </ul>
            </div>

            {/* Règlement des frais de scolarité */}
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">Règlement des frais de scolarité</h3>
              <ul className="list-disc list-inside space-y-1 text-gray-700">
                <li><span className="font-semibold text-red-600">Les frais de scolarité sont dus pour toute l'année, aucun remboursement ne sera effectué en cas de
                départ de l'élève.</span></li>
                <li>Dans le cas de paiement mensualisée, le règlement devra se faire au plus tard le jour des permanences de paiement selon le calendrier défini.</li>
              </ul>
            </div>
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
