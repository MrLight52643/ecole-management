import { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Mentions Légales',
  description: 'Mentions légales - École Arabe Mosquée Omar Creil',
}

export default function MentionsLegales() {
  return (
    <div className="min-h-screen bg-white">
      <div className="container mx-auto px-4 py-12 sm:py-16 lg:py-20">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-4xl font-bold text-gray-900 mb-8">Mentions Légales</h1>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">1. Informations sur l'éditeur</h2>
            <div className="text-gray-700 space-y-2">
              <p><strong>Nom:</strong> Mosquée Omar</p>
              <p><strong>Adresse:</strong> 1 rue Lamartine, 60100 Creil, France</p>
              <p><strong>Téléphone:</strong> 09 52 15 93 92</p>
              <p><strong>Site web:</strong> mosqueeomarcreil.fr</p>
              <p><strong>Nature de l'activité:</strong> École d'enseignement de la langue et culture arabes</p>
            </div>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">2. Directeur de la publication</h2>
            <p className="text-gray-700">
              La Mosquée Omar, représentée par ses responsables dûment autorisés.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">3. Hébergement</h2>
            <p className="text-gray-700">
              Le site est hébergé par un prestataire d'hébergement web ayant ses serveurs localisés en France.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">4. Propriété intellectuelle</h2>
            <p className="text-gray-700">
              L'ensemble du contenu du site (textes, images, logos, graphismes) est la propriété exclusive de la Mosquée Omar ou de ses partenaires.
              Toute reproduction, représentation, modification ou utilisation sans accord préalable est interdite et pourra entraîner des poursuites légales.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">5. Responsabilité</h2>
            <p className="text-gray-700 mb-4">
              La Mosquée Omar s'efforce de fournir des informations exactes et à jour. Cependant, elle ne peut garantir l'absence d'erreurs ou d'omissions.
            </p>
            <p className="text-gray-700">
              La Mosquée Omar décline toute responsabilité pour :
            </p>
            <ul className="list-disc list-inside text-gray-700 mt-2 space-y-1">
              <li>Les dommages directs ou indirects résultant de l'accès au site</li>
              <li>Les interruptions ou dysfonctionnements techniques</li>
              <li>Les contenus de sites externes vers lesquels des liens peuvent pointer</li>
              <li>Les données perdues ou altérées lors de la transmission</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">6. Limitations de responsabilité</h2>
            <p className="text-gray-700">
              L'utilisation du site est à vos risques et périls. La Mosquée Omar ne saurait être tenue responsable des pertes ou dommages
              résultant de l'utilisation de ce site, y compris mais sans limitation, les pertes de profits, les interruptions d'activités ou les données perdues.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">7. Modifications</h2>
            <p className="text-gray-700">
              La Mosquée Omar se réserve le droit de modifier à tout moment le contenu du site et ces mentions légales sans préavis.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">8. Contact</h2>
            <p className="text-gray-700">
              Pour toute question concernant ces mentions légales, vous pouvez nous contacter à :
            </p>
            <div className="mt-3 text-gray-700">
              <p>Mosquée Omar</p>
              <p>1 rue Lamartine, 60100 Creil</p>
              <p>Téléphone: 09 52 15 93 92</p>
            </div>
          </section>

          <section className="mb-8 pt-8 border-t border-gray-200">
            <p className="text-sm text-gray-500">
              Dernière mise à jour: {new Date().toLocaleDateString('fr-FR')}
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}
