<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class UploadController extends Controller
{
    /**
     * Recebe uma imagem e devolve a URL para guardar em photo_url.
     *
     * O disco é definido por UPLOAD_DISK no .env:
     *   - 'public' (por defeito) → storage/app/public (disco local + storage:link)
     *   - 's3'                   → object storage (recomendado em produção/escala)
     * Trocar de um para o outro NÃO exige alterações no frontend.
     */
    public function officerPhoto(Request $request)
    {
        return $this->storePhoto($request, 'officers');
    }

    /** Fotografia de um civil (perfil no registo de cidadãos). */
    public function civilianPhoto(Request $request)
    {
        return $this->storePhoto($request, 'civilians');
    }

    /**
     * Vídeo de bodycam.
     *
     * O limite acompanha o `upload_max_filesize` do contentor (ver docker/php.ini).
     * Devolve o URL público, o nome original e o tamanho, para o portal poder
     * mostrar o vídeo sem obrigar a descarregar.
     */
    public function bodycamVideo(Request $request)
    {
        $request->validate([
            'video' => ['required', 'file', 'mimetypes:video/mp4,video/webm,video/quicktime', 'max:131072'], // 128 MB
        ]);

        $ficheiro = $request->file('video');
        $disk = env('UPLOAD_DISK', 'public');
        $path = $ficheiro->store('bodycams', $disk);

        return response()->json([
            'url' => Storage::disk($disk)->url($path),
            'name' => $ficheiro->getClientOriginalName(),
            'size' => $ficheiro->getSize(),
            'mime' => $ficheiro->getMimeType(),
        ]);
    }

    /** Valida e guarda a imagem na pasta indicada, devolvendo o URL público. */
    private function storePhoto(Request $request, string $folder)
    {
        $request->validate([
            'photo' => ['required', 'image', 'mimes:png,jpg,jpeg', 'max:3072'], // 3 MB
        ]);

        $disk = env('UPLOAD_DISK', 'public');
        $path = $request->file('photo')->store($folder, $disk);

        return response()->json(['url' => Storage::disk($disk)->url($path)]);
    }
}
