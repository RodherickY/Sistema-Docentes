<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return response()->json([
        'app' => 'SIGED Backend API',
        'docs' => url('/api/docs'),
        'health' => url('/api/v1/health'),
    ]);
});

Route::get('/api/openapi.yaml', function () {
    $path = base_path('../docs/etapa-5-openapi.yaml');
    if (!is_file($path)) {
        abort(404, 'OpenAPI specification not found.');
    }
    return response(file_get_contents($path), 200, [
        'Content-Type' => 'application/yaml; charset=UTF-8',
    ]);
});

Route::get('/api/docs', function () {
    $html = <<<'HTML'
<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>SIGED API — OpenAPI / Swagger</title>
  <link rel="stylesheet" href="/vendor/swagger-ui/swagger-ui.css" />
</head>
<body style="margin:0;background:#F5F3FF;">
  <div id="swagger-ui"></div>
  <script src="/vendor/swagger-ui/swagger-ui-bundle.js"></script>
  <script>
    window.ui = SwaggerUIBundle({
      url: '/api/openapi.yaml',
      dom_id: '#swagger-ui',
      presets: [SwaggerUIBundle.presets.apis],
      layout: 'BaseLayout'
    });
  </script>
</body>
</html>
HTML;
    return response($html, 200, ['Content-Type' => 'text/html; charset=UTF-8']);
});
