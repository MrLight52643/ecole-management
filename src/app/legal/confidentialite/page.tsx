import { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Politique de Confidentialité',
  description: 'Politique de confidentialité - École Arabe Mosquée Omar Creil',
}

export default function Confidentialite() {
  return (
    <div className="min-h-screen bg-white">
      <div className="container mx-auto px-4 py-12 sm:py-16 lg:py-20">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-4xl font-bold text-gray-900 mb-8">Politique de Confidentialité</h1>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">1. Introduction</h2>
            <p className="text-gray-700">
              La Mosquée Omar ("nous", "notre" ou "la Mosquée") s'engage à protéger votre vie privée.
              Cette politique de confidentialité explique comment nous collectons, utilisons, divulguons et protégeons vos données personnelles.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">2. Données que nous collectons</h2>
            <p className="text-gray-700 mb-3">Nous collectons les données personnelles suivantes:</p>
            <ul className="list-disc list-inside text-gray-700 space-y-2">
              <li><strong>Données d'identité:</strong> Nom, prénom, date de naissance, adresse email, numéro de téléphone</li>
              <li><strong>Données d'inscription:</strong> Informations relatives à l'inscription à nos cours et activités</li>
              <li><strong>Données parentales:</strong> Pour les élèves mineurs, coordonnées des responsables légaux</li>
              <li><strong>Données de navigation:</strong> Adresse IP, type de navigateur, pages visitées, durée de visite</li>
              <li><strong>Données académiques:</strong> Présences, absences, justifications, évaluations</li>
              <li><strong>Documents:</strong> Photographies, vidéos (avec consentement explicite)</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">3. Finalités du traitement</h2>
            <p className="text-gray-700 mb-3">Vos données sont traitées pour les finalités suivantes:</p>
            <ul className="list-disc list-inside text-gray-700 space-y-2">
              <li>Gestion de votre inscription et de votre suivi pédagogique</li>
              <li>Amélioration de la qualité de nos services</li>
              <li>Communication d'informations importantes relatives aux cours et activités</li>
              <li>Respect des obligations légales et réglementaires</li>
              <li>Prévention des fraudes et des abus</li>
              <li>Analyse statistique et amélioration du site</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">4. Base légale du traitement</h2>
            <p className="text-gray-700">
              Le traitement de vos données personnelles est fondé sur:
            </p>
            <ul className="list-disc list-inside text-gray-700 mt-2 space-y-1">
              <li>Votre consentement explicite</li>
              <li>L'exécution de notre contrat avec vous</li>
              <li>Le respect de nos obligations légales</li>
              <li>Nos intérêts légitimes</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">5. Partage des données</h2>
            <p className="text-gray-700 mb-3">
              Vos données ne sont partagées que dans les cas suivants:
            </p>
            <ul className="list-disc list-inside text-gray-700 space-y-2">
              <li>Avec nos prestataires techniques (hébergeurs, services de communication)</li>
              <li>Avec les autorités compétentes si la loi l'exige</li>
              <li>Avec les parents/tuteurs pour les informations relatives aux élèves mineurs</li>
              <li>Avec les équipes pédagogiques pour la gestion académique</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">6. Sécurité des données</h2>
            <p className="text-gray-700">
              Nous mettons en œuvre des mesures techniques et organisationnelles appropriées pour protéger vos données contre:
            </p>
            <ul className="list-disc list-inside text-gray-700 mt-2 space-y-1">
              <li>L'accès non autorisé</li>
              <li>La modification, la destruction ou la divulgation non autorisées</li>
              <li>La perte ou l'altération accidentelles</li>
            </ul>
            <p className="text-gray-700 mt-3">
              Ces mesures incluent le chiffrement des données sensibles, l'authentification sécurisée et l'accès contrôlé aux données.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">7. Durée de conservation</h2>
            <p className="text-gray-700">
              Nous conservons vos données personnelles pendant la durée nécessaire pour:
            </p>
            <ul className="list-disc list-inside text-gray-700 mt-2 space-y-1">
              <li>Fournir nos services</li>
              <li>Respecter les obligations légales</li>
              <li>Résoudre les litiges et faire valoir nos droits</li>
            </ul>
            <p className="text-gray-700 mt-3">
              Une fois cette période expirée, vos données sont supprimées ou anonymisées.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">8. Vos droits</h2>
            <p className="text-gray-700 mb-3">
              Conformément au Règlement Général sur la Protection des Données (RGPD), vous disposez des droits suivants:
            </p>
            <ul className="list-disc list-inside text-gray-700 space-y-2">
              <li><strong>Droit d'accès:</strong> Consulter vos données personnelles</li>
              <li><strong>Droit de rectification:</strong> Corriger vos données inexactes</li>
              <li><strong>Droit à l'oubli:</strong> Demander la suppression de vos données</li>
              <li><strong>Droit à la portabilité:</strong> Recevoir vos données dans un format structuré</li>
              <li><strong>Droit d'opposition:</strong> Vous opposer au traitement de vos données</li>
              <li><strong>Droit à la limitation:</strong> Limiter le traitement de vos données</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">9. Exercer vos droits</h2>
            <p className="text-gray-700">
              Pour exercer vos droits, veuillez nous contacter à:
            </p>
            <div className="mt-3 text-gray-700">
              <p>Mosquée Omar</p>
              <p>1 rue Lamartine, 60100 Creil</p>
              <p>Téléphone: 09 52 15 93 92</p>
            </div>
            <p className="text-gray-700 mt-4">
              Nous traiterons votre demande dans un délai de 30 jours à compter de sa réception.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">10. Cookies</h2>
            <p className="text-gray-700">
              Notre site utilise des cookies pour améliorer votre expérience utilisateur. Ces cookies ne collectent que des données non identifiantes.
              Vous pouvez configurer votre navigateur pour refuser les cookies.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">11. Modifications de cette politique</h2>
            <p className="text-gray-700">
              Nous pouvons modifier cette politique de confidentialité à tout moment. Les modifications prennent effet immédiatement après leur publication sur le site.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">12. Recours</h2>
            <p className="text-gray-700">
              Si vous estimez que vos droits ne sont pas respectés, vous avez le droit de déposer une plainte auprès de la Commission Nationale de l'Informatique
              et des Libertés (CNIL) à l'adresse: www.cnil.fr
            </p>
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
