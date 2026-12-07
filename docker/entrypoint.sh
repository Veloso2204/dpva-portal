#!/bin/bash
set -e

# O Railway injeta a porta em $PORT — o Apache tem de a usar.
PORT="${PORT:-80}"

# Serviço de tempo real (Laravel Reverb): a mesma imagem, noutro serviço do
# Railway com APP_ROLE=reverb. Não serve o site nem mexe na base de dados.
if [ "${APP_ROLE:-web}" = "reverb" ]; then
  php artisan config:clear || true
  exec php artisan reverb:start --host=0.0.0.0 --port="${PORT}"
fi

sed -i "s/Listen 80/Listen ${PORT}/" /etc/apache2/ports.conf
sed -i "s/<VirtualHost \*:80>/<VirtualHost *:${PORT}>/" /etc/apache2/sites-available/000-default.conf

# Garantir um único MPM (prefork) — corrige "AH00534: More than one MPM loaded".
# Feito no arranque para não depender da cache do build.
rm -f /etc/apache2/mods-enabled/mpm_event.* /etc/apache2/mods-enabled/mpm_worker.* 2>/dev/null || true
a2enmod mpm_prefork >/dev/null 2>&1 || true

# Preparar a aplicação
php artisan package:discover --ansi || true
php artisan config:clear || true
php artisan migrate --force || true
php artisan storage:link || true

# Limpar o registo de atividade fora de validade (1 semana).
php artisan audit:prune || true

# Semear a BD apenas na primeira vez (se ainda não houver agentes)
COUNT=$(php artisan tinker --execute="echo \Illuminate\Support\Facades\Schema::hasTable('officers') ? \App\Models\Officer::count() : 0;" 2>/dev/null | tail -n1 | tr -dc '0-9')
if [ "${COUNT:-0}" = "0" ]; then
  echo "[DPVA] Base de dados vazia — a semear dados iniciais…"
  php artisan db:seed --force || true
fi

# Servir
exec apache2-foreground
