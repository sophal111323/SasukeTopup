#!/bin/bash
set -e

echo "=== 1. Setting up PostgreSQL user and database ==="
sudo -u postgres psql -c "CREATE USER dytopup_user WITH SUPERUSER PASSWORD 'postgres';" 2>/dev/null || true
sudo -u postgres psql -c "ALTER USER dytopup_user WITH SUPERUSER PASSWORD 'postgres';" 2>/dev/null || true
sudo -u postgres psql -c "CREATE DATABASE dytopup_local OWNER dytopup_user;" 2>/dev/null || true

echo "=== 2. Restoring database backup ==="
PGPASSWORD='postgres' psql -U dytopup_user -h 127.0.0.1 -d dytopup_local -f /root/vps_clean_backup.sql > /root/restore.log 2>&1 || true
echo "Database restore finished."

echo "=== 3. Extracting web application ==="
mkdir -p /var/www/prengchatopup
tar -xzf /root/app_deploy.tar.gz -C /var/www/prengchatopup
cd /var/www/prengchatopup

echo "=== 4. Updating .env on VPS ==="
sed -i 's|http://localhost:3000|http://72.60.208.127|g' .env
sed -i 's|TURNSTILE_ALLOWED_HOSTNAMES="localhost,"|TURNSTILE_ALLOWED_HOSTNAMES="localhost,72.60.208.127,"|g' .env

echo "=== 5. Installing npm dependencies ==="
npm install

echo "=== 6. Generating Prisma Client ==="
npx prisma generate

echo "=== 7. Building Next.js application ==="
npm run build

echo "=== 8. Starting PM2 process ==="
pm2 delete prengchatopup 2>/dev/null || true
pm2 start npm --name "prengchatopup" -- start
pm2 save
pm2 startup systemd -u root --hp /root || true

echo "=== 9. Configuring Caddy ==="
cat << 'CADDY_CONF' > /etc/caddy/Caddyfile
:80 {
    reverse_proxy 127.0.0.1:3000
}
CADDY_CONF
systemctl restart caddy

echo "=== 10. Configuring Firewall (UFW) ==="
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo "=== DEPLOYMENT COMPLETED SUCCESSFULLY ==="
pm2 status
curl -I http://127.0.0.1:3000
