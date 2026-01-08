#!/bin/bash

# Script pour corriger les imports logger cassés
# Les fichiers problématiques ont le pattern:
# import {
# import { logger } from '@/lib/utils/logger';
# ...autres imports... } from 'xxx';

echo "🔧 Correction des imports cassés du logger"
echo ""

# Liste des fichiers à corriger
FILES=(
  "src/app/admin/devoirs/page.tsx"
  "src/app/admin/justifications/voir-justification-modal.tsx"
  "src/app/admin/parametres/comptes/comptes-table.tsx"
  "src/app/parent/justifications/nouvelle-justification-button.tsx"
  "src/app/prof/devoirs/page.tsx"
  "src/components/forgot-password-dialog.tsx"
  "src/components/role-switcher.tsx"
  "src/components/shared/inscription-wizard-shared.tsx"
)

FIXED=0

for file in "${FILES[@]}"; do
  if [ -f "$file" ]; then
    echo "📝 Traitement: $file"

    # Créer un fichier temporaire
    tmpfile=$(mktemp)

    # Lire le fichier ligne par ligne
    in_broken_import=false
    while IFS= read -r line; do
      # Détecter le début d'un import cassé
      if [[ "$line" == "import {" ]]; then
        # Vérifier si la ligne suivante est l'import logger
        read -r nextline
        if [[ "$nextline" == "import { logger } from '@/lib/utils/logger';"* ]]; then
          # Import cassé détecté, sauter la ligne logger
          echo "$line" >> "$tmpfile"
          in_broken_import=true
          continue
        else
          # Pas cassé, écrire les deux lignes
          echo "$line" >> "$tmpfile"
          echo "$nextline" >> "$tmpfile"
        fi
      else
        echo "$line" >> "$tmpfile"
      fi
    done < "$file"

    # Si le fichier a été modifié, le remplacer et ajouter l'import logger à la fin des imports
    if [ "$in_broken_import" = true ]; then
      # Ajouter l'import logger après le dernier import
      awk '
        /^import / { last_import = NR }
        { lines[NR] = $0 }
        END {
          for (i = 1; i <= NR; i++) {
            print lines[i]
            if (i == last_import && lines[i] !~ /logger/) {
              print "import { logger } from '\''@/lib/utils/logger'\'';"
            }
          }
        }
      ' "$tmpfile" > "$file"

      echo "✅ Corrigé: $file"
      ((FIXED++))
    fi

    rm "$tmpfile"
  else
    echo "⚠️  Fichier introuvable: $file"
  fi
done

echo ""
echo "✨ Terminé! $FIXED fichiers corrigés"
