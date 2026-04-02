import { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Conditions Générales d\'Utilisation',
  description: 'Conditions générales d\'utilisation - École Arabe Mosquée Omar Creil',
}

export default function CGU() {
  return (
    <div className="min-h-screen bg-white">
      <div className="container mx-auto px-4 py-12 sm:py-16 lg:py-20">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-4xl font-bold text-gray-900 mb-8">Conditions Générales d'Utilisation</h1>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">1. Définitions</h2>
            <p className="text-gray-700 mb-3">
              Dans le présent document, les termes suivants ont les significations suivantes:
            </p>
            <ul className="list-disc list-inside text-gray-700 space-y-2">
              <li><strong>Site:</strong> Le site web et l'application de gestion de la Mosquée Omar</li>
              <li><strong>Utilisateur:</strong> Toute personne accédant et utilisant le Site</li>
              <li><strong>Mosquée Omar:</strong> L'institution à l'adresse 1 rue Lamartine, 60100 Creil</li>
              <li><strong>Services:</strong> Les services d'enseignement et de gestion pédagogique proposés</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">2. Objet</h2>
            <p className="text-gray-700">
              Ces Conditions Générales d'Utilisation régissent l'accès et l'utilisation du Site et des Services proposés par la Mosquée Omar.
              En utilisant le Site, vous acceptez sans réserve et dans leur intégralité les présentes conditions.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">3. Accès au Site</h2>
            <p className="text-gray-700 mb-3">
              L'accès au Site est gratuit pour certains contenus publics. L'accès à certaines sections du Site
              (espace privé, suivi des élèves) nécessite une authentification avec identifiants.
            </p>
            <p className="text-gray-700">
              L'utilisateur s'engage à:
            </p>
            <ul className="list-disc list-inside text-gray-700 mt-2 space-y-1">
              <li>Utiliser un identifiant et un mot de passe valides</li>
              <li>Garder confidentiels ses identifiants de connexion</li>
              <li>Notifier immédiatement la Mosquée de toute utilisation non autorisée de son compte</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">4. Utilisation du Site</h2>
            <p className="text-gray-700">
              L'utilisateur s'engage à utiliser le Site de manière légale, conforme aux lois et règlements en vigueur,
              et dans le respect des droits d'autrui.
            </p>
            <p className="text-gray-700 mt-3">
              L'utilisateur s'interdit expressément de:
            </p>
            <ul className="list-disc list-inside text-gray-700 mt-2 space-y-1">
              <li>Accéder ou tenter d'accéder à des zones restreintes du Site</li>
              <li>Modifier ou altérer le contenu du Site</li>
              <li>Télécharger des virus ou malwares</li>
              <li>Utiliser le Site à des fins commerciales sans autorisation</li>
              <li>Spam, harcèlement ou intimidation d'autres utilisateurs</li>
              <li>Violer les droits de propriété intellectuelle</li>
              <li>Usurper l'identité d'une autre personne</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">5. Contenu utilisateur</h2>
            <p className="text-gray-700">
              Tout contenu que vous soumettez (documents, messages, données) reste votre propriété.
              En le soumettant, vous accordez à la Mosquée Omar le droit d'utiliser ce contenu pour les finalités décrites dans la politique de confidentialité.
            </p>
            <p className="text-gray-700 mt-3">
              Vous garantissez que vous disposez de tous les droits nécessaires pour soumettre ce contenu
              et que celui-ci ne viole aucun droit de tiers.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">6. Droits d'auteur et propriété intellectuelle</h2>
            <p className="text-gray-700">
              L'ensemble du contenu du Site (textes, images, vidéos, graphiques, logos) est la propriété exclusive
              de la Mosquée Omar ou de ses partenaires, sauf indication contraire.
            </p>
            <p className="text-gray-700 mt-3">
              Aucune partie du Site ne peut être reproduite, distribuée, modifiée ou publiée sans l'autorisation préalable écrite de la Mosquée Omar.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">7. Inscription et inscription aux cours</h2>
            <p className="text-gray-700 mb-3">
              Pour s'inscrire aux cours, l'utilisateur doit:
            </p>
            <ul className="list-disc list-inside text-gray-700 space-y-2">
              <li>Fournir des informations exactes et complètes</li>
              <li>Accepter les présentes conditions et la politique de confidentialité</li>
              <li>S'acquitter des frais d'inscription selon les tarifs en vigueur</li>
              <li>Respecter le règlement intérieur de la Mosquée</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">8. Paiements</h2>
            <p className="text-gray-700">
              Les frais d'inscription et les frais de cours sont à payer selon les modalités définies par la Mosquée Omar.
              Les tarifs et conditions de paiement sont disponibles sur demande à la Mosquée.
            </p>
            <p className="text-gray-700 mt-3">
              La Mosquée se réserve le droit de modifier les tarifs avec un préavis raisonnable.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">9. Annulation et remboursement</h2>
            <p className="text-gray-700">
              Les conditions d'annulation et de remboursement sont définies dans le règlement intérieur de la Mosquée Omar.
              Pour plus d'informations, veuillez nous contacter directement.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">10. Responsabilité</h2>
            <p className="text-gray-700 mb-3">
              La Mosquée Omar s'efforce de fournir un Site et des Services de haute qualité. Cependant, nous déclinons toute responsabilité pour:
            </p>
            <ul className="list-disc list-inside text-gray-700 space-y-1">
              <li>Les erreurs, omissions ou inexactitudes du contenu</li>
              <li>Les interruptions ou dysfonctionnements du Site</li>
              <li>Les pertes de données ou dommages résultant de l'utilisation du Site</li>
              <li>Les actions d'autres utilisateurs</li>
              <li>Les contenus de sites externes auxquels des liens pointent</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">11. Limitation de responsabilité</h2>
            <p className="text-gray-700">
              En aucun cas la Mosquée Omar ne sera responsable des dommages indirects, accessoires, consécutifs ou exemplaires,
              y compris les pertes de profits ou de données, même si nous avons été avertis de la possibilité de tels dommages.
            </p>
            <p className="text-gray-700 mt-3">
              La responsabilité totale de la Mosquée Omar en vertu de ces conditions ne dépasse pas le montant des frais que vous avez payés au cours de l'année précédente.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">12. Interruption du Service</h2>
            <p className="text-gray-700">
              La Mosquée Omar se réserve le droit d'interrompre le Site ou le Service à tout moment, avec ou sans préavis,
              pour maintenance, mise à jour ou pour d'autres raisons.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">13. Résiliation</h2>
            <p className="text-gray-700">
              La Mosquée Omar se réserve le droit de résilier votre accès au Site ou aux Services à tout moment,
              notamment en cas de violation des présentes conditions ou de la loi.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">14. Liens externes</h2>
            <p className="text-gray-700">
              Le Site peut contenir des liens vers des sites externes. La Mosquée Omar ne peut être tenue responsable
              du contenu, des services ou de la disponibilité de ces sites externes.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">15. Loi applicable et juridiction</h2>
            <p className="text-gray-700">
              Les présentes conditions sont régies par la loi française.
              Tout différend sera soumis aux tribunaux compétents du ressort territorial de Creil.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">16. Modifications des conditions</h2>
            <p className="text-gray-700">
              La Mosquée Omar se réserve le droit de modifier ces conditions à tout moment.
              Les modifications prennent effet immédiatement après leur publication sur le Site.
              Votre utilisation continue du Site après les modifications signifie votre acceptation des nouvelles conditions.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-800 mb-4">17. Contact</h2>
            <p className="text-gray-700">
              Pour toute question ou réclamation concernant ces conditions, vous pouvez nous contacter à:
            </p>
            <div className="mt-3 text-gray-700">
              <p>Mosquée Omar</p>
              <p>1 rue Lamartine, 60100 Creil</p>
              <p>Téléphone: 09 52 15 93 92</p>
              <p>Site: mosqueeomarcreil.fr</p>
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
