#!/bin/sh
# ==============================================
# Taches planifiees de l'application (une fois par jour a 8h)
# - /api/notifications/rappels : relances J+1, J+3, J+5, J+7
# - /api/notifications/inscriptions-en-attente : alerte admin +5 jours
# - /api/notifications/justifications-a-valider : relances prof J+1, J+3, J+5
# ==============================================
set -e

# tzdata : sans ce paquet TZ est ignoree et crond declenche les taches en UTC
apk add --no-cache curl tzdata > /dev/null

# crond n'herite pas de l'environnement du conteneur
echo "CRON_SECRET='${CRON_SECRET}'" > /etc/environment

cat > /usr/local/bin/taches-quotidiennes <<'TASK'
#!/bin/sh
. /etc/environment

for route in rappels inscriptions-en-attente justifications-a-valider; do
  echo "[cron] $(date -Iseconds) -> $route"
  curl -sS -m 120 -H "Authorization: Bearer ${CRON_SECRET}" \
    "http://app:3004/api/notifications/${route}" || echo "[cron] echec $route"
  echo
done
TASK
chmod +x /usr/local/bin/taches-quotidiennes

echo "0 8 * * * /usr/local/bin/taches-quotidiennes" > /etc/crontabs/root

echo "Cron pret : taches quotidiennes a 08:00"
crond -f -l 8
