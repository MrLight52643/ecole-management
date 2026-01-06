import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { getMesClasses, getElevesClasse } from '@/lib/actions/professeur';
import { Users, Eye, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Image from 'next/image';

export default async function ProfElevesPage() {
  const classesResult = await getMesClasses();
  const mesClasses = classesResult.data || [];

  // Récupérer tous les élèves de toutes les classes
  const elevesPromises = mesClasses.map(async (classe) => {
    const result = await getElevesClasse(classe.id);
    return {
      classe,
      eleves: result.data || [],
    };
  });

  const classesAvecEleves = await Promise.all(elevesPromises);

  // Calculer l'âge
  const getAge = (dateNaissance: string) => {
    const today = new Date();
    const birth = new Date(dateNaissance);
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return age;
  };

  // Badge formule
  const getFormuleBadge = (formule: string) => {
    const colors: Record<string, string> = {
      'Coran Homme': 'bg-blue-100 text-blue-800',
      'Coran Femme': 'bg-pink-100 text-pink-800',
      'Coran Enfant': 'bg-green-100 text-green-800',
      'Arabe': 'bg-orange-100 text-orange-800',
    };

    return colors[formule] || 'bg-gray-100 text-gray-800';
  };

  const totalEleves = classesAvecEleves.reduce((sum, c) => sum + c.eleves.length, 0);

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Mes Élèves</h1>
        <p className="text-gray-600 mt-1">
          {totalEleves} élève{totalEleves > 1 ? 's' : ''} dans {mesClasses.length} classe{mesClasses.length > 1 ? 's' : ''}
        </p>
      </div>

      {/* Liste par classe */}
      {classesAvecEleves.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500 text-lg">
              Aucune classe affectée
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {classesAvecEleves.map(({ classe, eleves }) => (
            <Card key={classe.id}>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>{classe.nom}</span>
                  <Badge variant="secondary">
                    {eleves.length} élève{eleves.length > 1 ? 's' : ''}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {eleves.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">
                    Aucun élève dans cette classe
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b">
                          <th className="text-left py-3 px-4 font-medium text-gray-600">
                            Élève
                          </th>
                          <th className="text-left py-3 px-4 font-medium text-gray-600">
                            Âge
                          </th>
                          <th className="text-left py-3 px-4 font-medium text-gray-600">
                            Formule
                          </th>
                          <th className="text-left py-3 px-4 font-medium text-gray-600">
                            Téléphone
                          </th>
                          <th className="text-right py-3 px-4 font-medium text-gray-600">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {eleves.map((eleve) => (
                          <tr key={eleve.id} className="border-b hover:bg-gray-50">
                            <td className="py-3 px-4">
                              <div className="font-medium">
                                {eleve.prenom} {eleve.nom}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <span className="text-gray-600">
                                {getAge(eleve.date_naissance)} ans
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <Badge
                                variant="secondary"
                                className={getFormuleBadge(eleve.formule_inscription)}
                              >
                                {eleve.formule_inscription}
                              </Badge>
                            </td>
                            <td className="py-3 px-4">
                              {(() => {
                                // Déterminer quel numéro afficher selon WhatsApp sélectionné
                                const whatsappNumbers = [];
                                if (eleve.whatsapp_pere && eleve.telephone_tuteur) {
                                  whatsappNumbers.push({ label: 'Papa', number: eleve.telephone_tuteur });
                                }
                                if (eleve.whatsapp_maman && eleve.telephone_maman) {
                                  whatsappNumbers.push({ label: 'Maman', number: eleve.telephone_maman });
                                }

                                if (whatsappNumbers.length === 0) {
                                  return <span className="text-gray-400 text-sm">Non renseigné</span>;
                                }

                                return (
                                  <div className="flex flex-col gap-1.5">
                                    {whatsappNumbers.map((contact, idx) => (
                                      <div key={idx} className="flex items-center gap-2">
                                        <div className="flex items-center gap-1 text-sm">
                                          <Phone className="h-3.5 w-3.5 text-gray-500" />
                                          <span className="font-semibold text-blue-600 text-xs">{contact.label}:</span>
                                          <span className="font-mono text-gray-700">{contact.number}</span>
                                        </div>
                                        <a
                                          href={`https://wa.me/${contact.number.replace(/[^\d+]/g, '')}`}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center justify-center hover:opacity-80 transition-opacity"
                                          title={`Contacter ${contact.label} sur WhatsApp`}
                                        >
                                          <Image
                                            src="/whatsapp-icon.svg"
                                            alt="WhatsApp"
                                            width={20}
                                            height={20}
                                            className="hover:scale-110 transition-transform"
                                          />
                                        </a>
                                      </div>
                                    ))}
                                  </div>
                                );
                              })()}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <Link href={`/prof/eleves/${eleve.id}`}>
                                <Button variant="outline" size="sm">
                                  <Eye className="h-4 w-4 mr-2" />
                                  Voir
                                </Button>
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
