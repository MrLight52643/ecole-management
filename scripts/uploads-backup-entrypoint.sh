#!/bin/sh
# ==============================================
# Archive append-only du volume uploads (photos, assurances, justificatifs)
# - /source monte en lecture seule : les originaux ne peuvent pas etre abimes
# - rsync SANS --delete : un fichier efface cote app survit dans l'archive
# - noms de fichiers = UUID immuables, aucun risque d'ecrasement
# ==============================================
set -e

apk add --no-cache rsync > /dev/null

cat > /usr/local/bin/sauvegarde-uploads <<'TASK'
#!/bin/sh
echo "[uploads-backup] $(date -Iseconds) -> synchronisation"
rsync -a /source/ /archive/ || echo "[uploads-backup] echec rsync"
echo "[uploads-backup] $(find /archive -type f | wc -l) fichiers archives"
TASK
chmod +x /usr/local/bin/sauvegarde-uploads

# Premiere synchronisation immediate, sans attendre le cron
/usr/local/bin/sauvegarde-uploads

echo "0 2 * * * /usr/local/bin/sauvegarde-uploads" > /etc/crontabs/root

echo "Sauvegarde uploads prete : synchronisation quotidienne a 02:00"
crond -f -l 8
