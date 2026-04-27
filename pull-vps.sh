#!/bin/bash

# Script pour commiter et pusher les changements faits directement sur le VPS
# Usage: ./pull-vps.sh "message de commit"

set -e

MESSAGE="${1:-Update from VPS}"

echo "📦 Commit et push depuis le VPS..."
git add -A
git commit -m "$MESSAGE"
git push

echo "✅ Push terminé !"
