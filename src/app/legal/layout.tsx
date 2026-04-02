import Link from 'next/link'
import { Scale, Shield, FileText, ArrowLeft } from 'lucide-react'

const navLinks = [
  { href: '/legal/mentions-legales', label: 'Mentions légales', icon: Scale },
  { href: '/legal/confidentialite', label: 'Confidentialité', icon: Shield },
  { href: '/legal/cgu', label: 'CGU', icon: FileText },
]

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      {/* Header */}
      <div className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
        <div className="container mx-auto px-4 py-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 transition-colors mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            Retour
          </Link>
          <div className="mb-1">
            <span className="text-xs font-semibold uppercase tracking-widest text-blue-600 dark:text-blue-400">
              Mosquée Omar — École Arabe
            </span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Informations légales</h1>
        </div>
        {/* Nav tabs */}
        <div className="container mx-auto px-4">
          <nav className="flex gap-1 overflow-x-auto">
            {navLinks.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 border-b-2 border-transparent hover:border-gray-300 dark:hover:border-gray-600 transition-all whitespace-nowrap"
              >
                <Icon className="w-4 h-4" />
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      {/* Content */}
      <div className="container mx-auto px-4 py-10">
        <div className="max-w-3xl mx-auto">
          {children}
        </div>
      </div>

      {/* Footer */}
      <div className="container mx-auto px-4 pb-10">
        <div className="max-w-3xl mx-auto pt-8 border-t border-gray-200 dark:border-gray-800">
          <p className="text-center text-xs text-gray-400">
            © {new Date().getFullYear()} Mosquée Omar · 1 rue Lamartine, 60100 Creil · 09 52 15 93 92 · mosqueeomarcreil.fr
          </p>
        </div>
      </div>
    </div>
  )
}
