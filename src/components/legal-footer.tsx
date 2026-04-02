import Link from 'next/link'

export function LegalFooter() {
  return (
    <footer className="w-full border-t border-gray-200 dark:border-gray-800 py-3 mt-auto">
      <div className="flex justify-center gap-4 text-xs text-gray-400 dark:text-gray-600">
        <Link href="/legal/mentions-legales" className="hover:text-gray-600 dark:hover:text-gray-400 transition-colors">
          Mentions légales
        </Link>
        <span>·</span>
        <Link href="/legal/confidentialite" className="hover:text-gray-600 dark:hover:text-gray-400 transition-colors">
          Confidentialité
        </Link>
        <span>·</span>
        <Link href="/legal/cgu" className="hover:text-gray-600 dark:hover:text-gray-400 transition-colors">
          CGU
        </Link>
      </div>
    </footer>
  )
}
