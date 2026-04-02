import { Metadata } from 'next'
import { Building2, Phone, Globe, MapPin, Server } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Mentions Légales — Mosquée Omar',
  description: 'Mentions légales de l\'école arabe de la Mosquée Omar à Creil',
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-3 pb-2 border-b border-gray-100 dark:border-gray-800">
        {title}
      </h2>
      <div className="text-gray-600 dark:text-gray-400 leading-relaxed space-y-2">
        {children}
      </div>
    </section>
  )
}

export default function MentionsLegales() {
  return (
    <div>
      {/* Intro card */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-6 mb-8 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-blue-50 dark:bg-blue-950 rounded-lg">
              <Building2 className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wide font-medium mb-1">Éditeur</p>
              <p className="text-sm font-semibold text-gray-900 dark:text-white">Mosquée Omar</p>
              <p className="text-xs text-gray-500">École d'enseignement de la langue arabe</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="p-2 bg-blue-50 dark:bg-blue-950 rounded-lg">
              <MapPin className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wide font-medium mb-1">Adresse</p>
              <p className="text-sm font-semibold text-gray-900 dark:text-white">1 rue Lamartine</p>
              <p className="text-xs text-gray-500">60100 Creil, France</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="p-2 bg-blue-50 dark:bg-blue-950 rounded-lg">
              <Phone className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wide font-medium mb-1">Téléphone</p>
              <p className="text-sm font-semibold text-gray-900 dark:text-white">09 52 15 93 92</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="p-2 bg-blue-50 dark:bg-blue-950 rounded-lg">
              <Globe className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wide font-medium mb-1">Site web</p>
              <p className="text-sm font-semibold text-gray-900 dark:text-white">mosqueeomarcreil.fr</p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-8 shadow-sm space-y-0">

        <Section title="1. Directeur de la publication">
          <p>
            La Mosquée Omar, représentée par ses responsables dûment autorisés.
          </p>
        </Section>

        <Section title="2. Hébergement">
          <div className="flex items-start gap-3 p-4 bg-gray-50 dark:bg-gray-800 rounded-xl">
            <div className="p-2 bg-white dark:bg-gray-700 rounded-lg shadow-sm">
              <Server className="w-4 h-4 text-gray-500" />
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-900 dark:text-white">Hetzner Online GmbH</p>
              <p className="text-sm text-gray-500">Industriestr. 25, 91710 Gunzenhausen, Allemagne</p>
              <p className="text-sm text-gray-500 mt-1">Serveurs hébergés en Allemagne (UE)</p>
            </div>
          </div>
        </Section>

        <Section title="3. Propriété intellectuelle">
          <p>
            L'ensemble du contenu du site (textes, images, logos, graphismes) est la propriété exclusive
            de la Mosquée Omar ou de ses partenaires.
          </p>
          <p>
            Toute reproduction, représentation, modification ou utilisation sans accord préalable écrit est
            interdite et pourra entraîner des poursuites légales.
          </p>
        </Section>

        <Section title="4. Responsabilité">
          <p>
            La Mosquée Omar s'efforce de fournir des informations exactes et à jour, sans pouvoir garantir
            l'absence d'erreurs ou d'omissions.
          </p>
          <p>La Mosquée Omar décline toute responsabilité pour :</p>
          <ul className="mt-2 space-y-1">
            {[
              'Les dommages directs ou indirects résultant de l\'accès au site',
              'Les interruptions ou dysfonctionnements techniques',
              'Les contenus de sites externes vers lesquels des liens peuvent pointer',
              'Les données perdues ou altérées lors de la transmission',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-blue-400 shrink-0" />
                {item}
              </li>
            ))}
          </ul>
        </Section>

        <Section title="5. Modifications">
          <p>
            La Mosquée Omar se réserve le droit de modifier à tout moment le contenu du site et ces
            mentions légales sans préavis.
          </p>
        </Section>

        <div className="pt-4 mt-4 border-t border-gray-100 dark:border-gray-800">
          <p className="text-xs text-gray-400">
            Dernière mise à jour: {new Date().toLocaleDateString('fr-FR')}
          </p>
        </div>
      </div>
    </div>
  )
}
