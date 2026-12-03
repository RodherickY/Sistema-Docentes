<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class FileStorageService
{
    public const MAX_BYTES = 20971520; // 20 MB

    private const ALLOWED_EXTENSIONS = ['doc', 'docx', 'pdf'];

    private const CANONICAL_MIMES = [
        'pdf' => 'application/pdf',
        'doc' => 'application/msword',
        'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];

    public function validateAndStoreCompressed(UploadedFile $file, string $scope): array
    {
        if (!$file->isValid()) {
            throw ValidationException::withMessages(['file' => ['El archivo subido es inválido o está dañado.']]);
        }

        $size = $file->getSize() ?: 0;
        if ($size <= 0 || $size > self::MAX_BYTES) {
            throw ValidationException::withMessages(['file' => ['El archivo debe pesar entre 1 byte y 20 MB como máximo.']]);
        }

        $ext = strtolower($file->getClientOriginalExtension());
        if (!in_array($ext, self::ALLOWED_EXTENSIONS, true)) {
            throw ValidationException::withMessages(['file' => ['Solo se permiten archivos .doc, .docx o .pdf.']]);
        }

        $rawBytes = file_get_contents($file->getRealPath());
        if ($rawBytes === false) {
            throw ValidationException::withMessages(['file' => ['No se pudo leer el archivo temporal.']]);
        }

        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $detectedMime = $finfo->buffer($rawBytes) ?: 'application/octet-stream';

        if (!$this->matchesSignature($ext, $detectedMime, $rawBytes)) {
            throw ValidationException::withMessages([
                'file' => ["El contenido real del archivo ({$detectedMime}) no corresponde a un documento .{$ext} válido."],
            ]);
        }

        if ($ext === 'docx') {
            $archive = new \ZipArchive();
            $opened = $archive->open($file->getRealPath());
            $validWordDocument = $opened === true
                && $archive->locateName('[Content_Types].xml') !== false
                && $archive->locateName('word/document.xml') !== false;
            if ($opened === true) {
                $archive->close();
            }
            if (!$validWordDocument) {
                throw ValidationException::withMessages([
                    'file' => ['El archivo .docx no contiene la estructura de un documento de Word válido.'],
                ]);
            }
        }

        $compressed = gzencode($rawBytes, 6);
        if ($compressed === false) {
            throw new \RuntimeException('No se pudo comprimir el archivo en el servidor.');
        }

        $relativePath = sprintf(
            'vault/%s/%s/%s.bin.gz',
            preg_replace('/[^a-z0-9_-]/i', '', $scope),
            now()->format('Y/m'),
            Str::uuid()->toString()
        );

        $fullPath = storage_path('app/private/' . $relativePath);
        $dir = dirname($fullPath);
        if (!is_dir($dir)) {
            mkdir($dir, 0775, true);
        }

        file_put_contents($fullPath, $compressed);

        return [
            'original_filename' => $this->sanitizeFilename($file->getClientOriginalName(), $ext),
            'mime_type' => self::CANONICAL_MIMES[$ext],
            'original_size_bytes' => strlen($rawBytes),
            'compressed_size_bytes' => strlen($compressed),
            'compression_algo' => 'gzip',
            'storage_path' => $relativePath,
            'sha256_checksum' => hash('sha256', $rawBytes),
        ];
    }

    public function streamDownload(string $storagePath, string $originalFilename, string $mimeType): StreamedResponse
    {
        $fullPath = storage_path('app/private/' . ltrim($storagePath, '/'));
        if (!is_file($fullPath)) {
            abort(404, 'El archivo solicitado no se encuentra en el almacenamiento privado.');
        }

        $compressed = file_get_contents($fullPath);
        $raw = $compressed !== false ? @gzdecode($compressed) : false;
        if ($raw === false) {
            abort(500, 'No se pudo descomprimir el archivo solicitado.');
        }

        $safeName = str_replace(['"', "\r", "\n"], '', $originalFilename);

        return response()->streamDownload(function () use ($raw) {
            echo $raw;
        }, $safeName, [
            'Content-Type' => $mimeType,
            'Content-Length' => (string) strlen($raw),
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store',
        ]);
    }

    public function deleteQuietly(?string $storagePath): void
    {
        if (!$storagePath) {
            return;
        }
        $fullPath = storage_path('app/private/' . ltrim($storagePath, '/'));
        if (is_file($fullPath)) {
            @unlink($fullPath);
        }
    }

    private function matchesSignature(string $ext, string $detectedMime, string $bytes): bool
    {
        if ($ext === 'pdf') {
            return str_starts_with($bytes, '%PDF-') && in_array($detectedMime, ['application/pdf', 'application/octet-stream'], true);
        }
        if ($ext === 'docx') {
            $allowed = [
                'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                'application/zip',
                'application/octet-stream',
            ];
            return str_starts_with($bytes, "PK\x03\x04") && in_array($detectedMime, $allowed, true);
        }
        if ($ext === 'doc') {
            $allowed = ['application/msword', 'application/CDFV2', 'application/octet-stream'];
            return str_starts_with($bytes, "\xD0\xCF\x11\xE0") && in_array($detectedMime, $allowed, true);
        }
        return false;
    }

    private function sanitizeFilename(string $name, string $ext): string
    {
        $base = pathinfo($name, PATHINFO_FILENAME);
        $clean = preg_replace('/[^A-Za-z0-9._ -]/', '_', $base) ?: 'documento';
        return trim($clean) . '.' . $ext;
    }
}
