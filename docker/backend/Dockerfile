FROM php:8.3-cli-alpine

RUN apk add --no-cache \
    bash \
    curl \
    git \
    unzip \
    icu-dev \
    libpq-dev \
    libzip-dev \
    sqlite-dev \
    zlib-dev \
    file \
    libmagic

RUN docker-php-ext-install \
    pdo \
    pdo_pgsql \
    pdo_sqlite \
    pgsql \
    intl \
    zip \
    bcmath

COPY --from=composer:2.8 /usr/bin/composer /usr/bin/composer

COPY docker/backend/php.ini /usr/local/etc/php/conf.d/99-siged.ini
COPY docker/backend/entrypoint.sh /usr/local/bin/siged-entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/siged-entrypoint.sh && chmod +x /usr/local/bin/siged-entrypoint.sh

WORKDIR /var/www/html

EXPOSE 8000

ENTRYPOINT ["/usr/local/bin/siged-entrypoint.sh"]
