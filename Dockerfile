# =====================================================================
#  DPVA — imagem única (Angular compilado + API Laravel) para o Railway
# =====================================================================

# ---------- Etapa 1: compilar o frontend Angular ----------
FROM node:20-alpine AS frontend
WORKDIR /app
COPY Frontend/package*.json ./
RUN npm ci
COPY Frontend/ ./
RUN npm run build -- --configuration production
# Saída: /app/dist/dpva-portal/browser

# ---------- Etapa 2: backend Laravel + servir o Angular ----------
FROM php:8.2-apache AS app

# Extensões PHP necessárias (Postgres; pcntl para o Reverb tratar os sinais
# do sistema — sem ela, `reverb:start` termina logo no arranque) + utilitários
RUN apt-get update \
 && apt-get install -y --no-install-recommends libpq-dev unzip git \
 && docker-php-ext-install pdo pdo_pgsql pcntl \
 && rm -f /etc/apache2/mods-enabled/mpm_event.* /etc/apache2/mods-enabled/mpm_worker.* \
 && a2enmod mpm_prefork rewrite \
 && rm -rf /var/lib/apt/lists/*

# Limites de upload/post do PHP (anexos de candidaturas, imagens embutidas)
COPY docker/php.ini /usr/local/etc/php/conf.d/dpva.ini

# Composer
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html

# Dependências PHP (sem dev)
COPY Backend/composer.json Backend/composer.lock ./
RUN composer install --no-dev --optimize-autoloader --no-interaction --no-scripts

# Código do backend
COPY Backend/ ./

# Frontend compilado → /public (o Laravel serve estes ficheiros)
COPY --from=frontend /app/dist/dpva-portal/browser/ ./public/

# Descoberta de packages + permissões
RUN mkdir -p storage/framework/views storage/framework/cache/data storage/framework/sessions storage/logs bootstrap/cache \
 && chown -R www-data:www-data storage bootstrap/cache \
 && chmod -R 775 storage bootstrap/cache \
 && composer dump-autoload --optimize

# Configuração do Apache (docroot = public, .htaccess ativo)
COPY docker/000-default.conf /etc/apache2/sites-available/000-default.conf

# Arranque
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh

CMD ["entrypoint.sh"]
