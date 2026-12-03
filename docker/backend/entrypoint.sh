#!/usr/bin/env bash
set -e

cd /var/www/html

if [ -f "composer.json" ]; then
  if [ ! -f "vendor/autoload.php" ]; then
    composer install --no-interaction --prefer-dist
  fi

  if [ ! -f ".env" ] && [ -f ".env.example" ]; then
    cp .env.example .env
  fi

  if [ -f ".env" ] && grep -q '^APP_KEY=$' .env; then
    php artisan key:generate --force
  fi

  mkdir -p storage/app/private/vault storage/framework/cache storage/framework/sessions storage/framework/views bootstrap/cache

  if [ -f "artisan" ]; then
    php artisan migrate --force
    if [ "${SIGED_AUTO_SEED:-true}" = "true" ]; then
      php artisan db:seed --force
    fi
    # Preserve Docker Compose environment variables in Laravel's HTTP child process.
    exec php artisan serve --host=0.0.0.0 --port=8000 --no-reload
  fi
fi

echo "SIGED backend waiting for Laravel files..."
tail -f /dev/null
