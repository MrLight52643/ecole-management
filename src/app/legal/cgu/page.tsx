import { Metadata } from 'next'
import { KeyRound, ShieldAlert, BookOpen, Scale, RefreshCw } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Conditions Générales d\'Utilisation — Mosquée Omar',
  description: 'Conditions générales d\'utilisation de l\'application de gestion de l\'école arabe',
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

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-1.5 mt-2">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2 text-sm">
          <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-blue-400 shrink-0" />
          {item}
        </li>
      ))}
    </ul>
  )
}

export default function CGU() {
  return (
    <div>
      {/* Intro banner */}
      <div className="bg-amber-50 dark:bg-amber-950 border border-amber-100 dark:border-amber-900 rounded-2xl p-5 mb-8">
        <div className="flex items-start gap-3">
          <div className="p-2 bg-amber-100 dark:bg-amber-900 rounded-lg">
            <Scale className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          </div>
          <div>
            <p className="text-sm font-semibold text-amber-900 dark:text-amber-100">Conditions d'utilisation</p>
            <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">
              En utilisant ce site, vous acceptez sans réserve les présentes conditions.
              Veuillez les lire attentivement avant toute utilisation.
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-8 shadow-sm">

        <Section title="1. Définitions">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
            {[
              { term: 'Site', def: 'Application de gestion de la Mosquée Omar' },
              { term: 'Utilisateur', def: 'Toute personne accédant au Site' },
              { term: 'Mosquée Omar', def: 'Institution sise 1 rue Lamartine, 60100 Creil' },
              { term: 'Services', def: 'Services d\'enseignement et de gestion pédagogique' },
            ].map(({ term, def }) => (
              <div key={term} className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3">
                <p className="text-sm font-semibold text-gray-900 dark:text-white">{term}</p>
                <p className="text-xs text-gray-500 mt-0.5">{def}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section title="2. Objet">
          <p>
            Ces conditions régissent l'accès et l'utilisation du Site et des Services proposés par la Mosquée Omar.
            Leur acceptation est pleine et entière dès votre utilisation du Site.
          </p>
        </Section>

        <Section title="3. Accès au Site">
          <div className="flex items-start gap-3 p-4 bg-gray-50 dark:bg-gray-800 rounded-xl">
            <div className="p-2 bg-white dark:bg-gray-700 rounded-lg shadow-sm shrink-0">
              <KeyRound className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Accès authentifié</p>
              <p className="text-sm text-gray-500 mb-2">
                Les espaces privés (suivi des élèves, présences) nécessitent une authentification.
              </p>
              <BulletList items={[
                'Utiliser des identifiants valides',
                'Garder vos identifiants de connexion confidentiels',
                'Notifier immédiatement tout accès non autorisé',
              ]} />
            </div>
          </div>
        </Section>

        <Section title="4. Utilisation du Site">
          <div className="flex items-start gap-3 p-4 bg-red-50 dark:bg-red-950 rounded-xl border border-red-100 dark:border-red-900">
            <div className="p-2 bg-white dark:bg-gray-800 rounded-lg shadow-sm shrink-0">
              <ShieldAlert className="w-4 h-4 text-red-500" />
            </div>
            <div>
              <p className="text-sm font-semibold text-red-800 dark:text-red-200 mb-2">Utilisations interdites</p>
              <BulletList items={[
                'Accéder à des zones restreintes du Site',
                'Modifier ou altérer le contenu du Site',
                'Télécharger des virus ou logiciels malveillants',
                'Utiliser le Site à des fins commerciales sans autorisation',
                'Harcèlement ou intimidation d\'autres utilisateurs',
                'Violation des droits de propriété intellectuelle',
                'Usurpation de l\'identité d\'une autre personne',
              ]} />
            </div>
          </div>
        </Section>

        <Section title="5. Contenu utilisateur">
          <p>
            Tout contenu soumis reste votre propriété. En le soumettant, vous accordez à la Mosquée
            Omar le droit de l'utiliser pour les finalités décrites dans la politique de confidentialité.
          </p>
          <p>
            Vous garantissez disposer de tous les droits nécessaires pour soumettre ce contenu.
          </p>
        </Section>

        <Section title="6. Propriété intellectuelle">
          <div className="flex items-start gap-3 p-4 bg-gray-50 dark:bg-gray-800 rounded-xl">
            <div className="p-2 bg-white dark:bg-gray-700 rounded-lg shadow-sm shrink-0">
              <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                L'ensemble du contenu du Site (textes, images, vidéos, graphiques, logos) est la propriété
                exclusive de la Mosquée Omar ou de ses partenaires.
              </p>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
                Aucune reproduction, distribution ou modification n'est autorisée sans accord préalable écrit.
              </p>
            </div>
          </div>
        </Section>

        <Section title="7. Inscription aux cours">
          <p>Pour s'inscrire aux cours, l'utilisateur doit :</p>
          <BulletList items={[
            'Fournir des informations exactes et complètes',
            'Accepter les présentes conditions et la politique de confidentialité',
            'Respecter le règlement intérieur de la Mosquée',
          ]} />
        </Section>

        <Section title="8. Responsabilité">
          <p>La Mosquée Omar décline toute responsabilité pour :</p>
          <BulletList items={[
            'Les erreurs, omissions ou inexactitudes du contenu',
            'Les interruptions ou dysfonctionnements du Site',
            'Les pertes de données résultant de l\'utilisation du Site',
            'Les actions d\'autres utilisateurs',
            'Les contenus de sites externes',
          ]} />
          <p className="text-sm mt-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-xl">
            La responsabilité totale de la Mosquée Omar ne dépasse pas le montant des frais éventuellement payés au cours de l'année précédente.
          </p>
        </Section>

        <Section title="9. Résiliation">
          <p>
            La Mosquée Omar se réserve le droit de résilier votre accès au Site ou aux Services à tout
            moment, notamment en cas de violation des présentes conditions ou de la loi.
          </p>
        </Section>

        <Section title="10. Loi applicable">
          <div className="flex items-start gap-3 p-4 bg-gray-50 dark:bg-gray-800 rounded-xl">
            <div className="p-2 bg-white dark:bg-gray-700 rounded-lg shadow-sm shrink-0">
              <Scale className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="text-sm text-gray-600 dark:text-gray-400">
              <p>Régies par la <strong className="text-gray-900 dark:text-white">loi française</strong>.</p>
              <p className="mt-1">
                Tout différend sera soumis aux tribunaux compétents du ressort de <strong className="text-gray-900 dark:text-white">Creil</strong>.
              </p>
            </div>
          </div>
        </Section>

        <Section title="11. Modifications">
          <div className="flex items-start gap-3 p-4 bg-gray-50 dark:bg-gray-800 rounded-xl">
            <div className="p-2 bg-white dark:bg-gray-700 rounded-lg shadow-sm shrink-0">
              <RefreshCw className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Nous pouvons modifier ces conditions à tout moment. L'utilisation continue du Site après
              les modifications vaut acceptation des nouvelles conditions.
            </p>
          </div>
        </Section>

        <Section title="12. Contact">
          <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4 text-sm text-gray-600 dark:text-gray-400 space-y-1">
            <p><strong className="text-gray-900 dark:text-white">Mosquée Omar</strong></p>
            <p>1 rue Lamartine, 60100 Creil</p>
            <p>Téléphone: 09 52 15 93 92</p>
            <p>Site: mosqueeomarcreil.fr</p>
          </div>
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
