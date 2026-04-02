import { Metadata } from 'next'
import { Database, Lock, UserCheck, Clock, Share2, Cookie } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Politique de Confidentialité — Mosquée Omar',
  description: 'Politique de confidentialité et protection des données personnelles',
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

function InfoCard({ icon: Icon, title, items }: { icon: React.ElementType; title: string; items: string[] }) {
  return (
    <div className="flex items-start gap-3 p-4 bg-gray-50 dark:bg-gray-800 rounded-xl">
      <div className="p-2 bg-white dark:bg-gray-700 rounded-lg shadow-sm shrink-0">
        <Icon className="w-4 h-4 text-blue-600 dark:text-blue-400" />
      </div>
      <div>
        <p className="text-sm font-semibold text-gray-900 dark:text-white mb-2">{title}</p>
        <ul className="space-y-1">
          {items.map((item) => (
            <li key={item} className="flex items-start gap-2 text-sm text-gray-500 dark:text-gray-400">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-blue-400 shrink-0" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export default function Confidentialite() {
  return (
    <div>
      {/* Intro banner */}
      <div className="bg-blue-50 dark:bg-blue-950 border border-blue-100 dark:border-blue-900 rounded-2xl p-5 mb-8">
        <div className="flex items-start gap-3">
          <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg">
            <Lock className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <p className="text-sm font-semibold text-blue-900 dark:text-blue-100">Protection de vos données</p>
            <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
              La Mosquée Omar s'engage à protéger votre vie privée conformément au RGPD.
              Cette politique explique comment nous collectons, utilisons et protégeons vos données personnelles.
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-8 shadow-sm">

        <Section title="1. Données que nous collectons">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
            <InfoCard
              icon={Database}
              title="Données personnelles"
              items={['Nom, prénom, date de naissance', 'Adresse email et téléphone', 'Coordonnées des responsables légaux']}
            />
            <InfoCard
              icon={UserCheck}
              title="Données académiques"
              items={['Inscriptions et présences', 'Absences et justifications', 'Évaluations et résultats']}
            />
          </div>
        </Section>

        <Section title="2. Finalités du traitement">
          <ul className="space-y-2 mt-1">
            {[
              'Gestion de l\'inscription et du suivi pédagogique',
              'Communication d\'informations relatives aux cours et activités',
              'Amélioration de la qualité de nos services',
              'Respect des obligations légales et réglementaires',
              'Prévention des fraudes et des abus',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2 text-sm">
                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-blue-400 shrink-0" />
                {item}
              </li>
            ))}
          </ul>
        </Section>

        <Section title="3. Base légale du traitement">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-2">
            {['Consentement', 'Exécution du contrat', 'Obligation légale', 'Intérêts légitimes'].map((base) => (
              <div key={base} className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3 text-center">
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300">{base}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section title="4. Partage des données">
          <InfoCard
            icon={Share2}
            title="Destinataires"
            items={[
              'Prestataires techniques (hébergement, communication)',
              'Autorités compétentes si la loi l\'exige',
              'Parents/tuteurs pour les élèves mineurs',
              'Équipes pédagogiques pour la gestion académique',
            ]}
          />
        </Section>

        <Section title="5. Sécurité">
          <InfoCard
            icon={Lock}
            title="Mesures de protection"
            items={[
              'Chiffrement des données sensibles',
              'Authentification sécurisée et accès contrôlé',
              'Protection contre la modification ou destruction non autorisées',
            ]}
          />
        </Section>

        <Section title="6. Durée de conservation">
          <InfoCard
            icon={Clock}
            title="Conditions de conservation"
            items={[
              'Pendant la durée nécessaire à la fourniture des services',
              'Pour le respect des obligations légales',
              'Suppression ou anonymisation à l\'expiration',
            ]}
          />
        </Section>

        <Section title="7. Vos droits (RGPD)">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-2">
            {[
              { label: 'Accès', desc: 'Consulter vos données' },
              { label: 'Rectification', desc: 'Corriger vos données' },
              { label: 'Oubli', desc: 'Demander la suppression' },
              { label: 'Portabilité', desc: 'Recevoir vos données' },
              { label: 'Opposition', desc: 'S\'opposer au traitement' },
              { label: 'Limitation', desc: 'Limiter le traitement' },
            ].map(({ label, desc }) => (
              <div key={label} className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3">
                <p className="text-sm font-semibold text-gray-900 dark:text-white">{label}</p>
                <p className="text-xs text-gray-500 mt-0.5">{desc}</p>
              </div>
            ))}
          </div>
          <p className="text-sm mt-4">
            Pour exercer vos droits, contactez-nous à <strong className="text-gray-900 dark:text-white">1 rue Lamartine, 60100 Creil</strong> ou
            au <strong className="text-gray-900 dark:text-white">09 52 15 93 92</strong>. Nous traitons votre demande sous 30 jours.
          </p>
        </Section>

        <Section title="8. Cookies">
          <InfoCard
            icon={Cookie}
            title="Utilisation des cookies"
            items={[
              'Cookies de session pour l\'authentification',
              'Aucun cookie de tracking ou de publicité',
              'Configuration possible dans votre navigateur',
            ]}
          />
        </Section>

        <Section title="9. Modifications">
          <p>
            Nous pouvons modifier cette politique à tout moment. Les modifications prennent effet
            immédiatement après leur publication sur le site.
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
