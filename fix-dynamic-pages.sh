#!/bin/bash

# Script pour ajouter export const dynamic = 'force-dynamic' aux pages qui utilisent cookies
# Cela évite à Next.js d'essayer de les rendre statiquement pendant le build

echo "🔧 Ajout de force-dynamic aux pages protégées..."

# Pages admin
for page in \
  src/app/admin/dashboard/page.tsx \
  src/app/admin/eleves/page.tsx \
  src/app/admin/inscriptions/page.tsx \
  src/app/admin/professeurs/page.tsx \
  src/app/admin/archives/page.tsx \
  src/app/admin/cycle-scolaire/page.tsx \
  src/app/admin/groupes/page.tsx \
  src/app/admin/heures-professeurs/page.tsx
do
  if [ -f "$page" ]; then
    # Vérifier si dynamic n'est pas déjà présent
    if ! grep -q "export const dynamic" "$page"; then
      # Trouver la dernière ligne d'import ou la première ligne non-vide
      # Ajouter après les imports
      sed -i '1,/^$/!b; /^$/a\
// Force dynamic rendering (uses cookies for auth)\
export const dynamic = '\''force-dynamic'\'';' "$page"
      echo "✅ $page"
    else
      echo "⏭️  $page (déjà configuré)"
    fi
  fi
done

# Pages parent
for page in \
  src/app/parent/dashboard/page.tsx \
  src/app/parent/enfants/page.tsx \
  src/app/parent/justifications/page.tsx \
  src/app/parent/prises-en-charge/page.tsx \
  src/app/parent/parametres/page.tsx
do
  if [ -f "$page" ]; then
    if ! grep -q "export const dynamic" "$page"; then
      sed -i '1,/^$/!b; /^$/a\
// Force dynamic rendering (uses cookies for auth)\
export const dynamic = '\''force-dynamic'\'';' "$page"
      echo "✅ $page"
    else
      echo "⏭️  $page (déjà configuré)"
    fi
  fi
done

# Pages prof
for page in \
  src/app/prof/dashboard/page.tsx \
  src/app/prof/appel/page.tsx \
  src/app/prof/eleves/page.tsx \
  src/app/prof/comportement/page.tsx \
  src/app/prof/recitations/page.tsx \
  src/app/prof/parametres/page.tsx
do
  if [ -f "$page" ]; then
    if ! grep -q "export const dynamic" "$page"; then
      sed -i '1,/^$/!b; /^$/a\
// Force dynamic rendering (uses cookies for auth)\
export const dynamic = '\''force-dynamic'\'';' "$page"
      echo "✅ $page"
    else
      echo "⏭️  $page (déjà configuré)"
    fi
  fi
done

# Pages inscription (utilisent cookies pour vérifier si ouvert)
for page in \
  src/app/inscription/page.tsx \
  src/app/inscription/adulte/page.tsx \
  src/app/inscription/enfant/page.tsx \
  src/app/page.tsx
do
  if [ -f "$page" ]; then
    if ! grep -q "export const dynamic" "$page"; then
      sed -i '1,/^$/!b; /^$/a\
// Force dynamic rendering (uses cookies)\
export const dynamic = '\''force-dynamic'\'';' "$page"
      echo "✅ $page"
    else
      echo "⏭️  $page (déjà configuré)"
    fi
  fi
done

echo ""
echo "✅ Terminé ! Les pages ne tenteront plus de static rendering pendant le build."
echo "⚡ Impact attendu : Réduction du build time de ~20-30%"
