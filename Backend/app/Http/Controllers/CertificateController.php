<?php

namespace App\Http\Controllers;

use App\Models\Certificate;
use App\Models\Officer;
use App\Services\DiscordNotifier;
use App\Services\Notifier;
use Illuminate\Http\Request;

class CertificateController extends Controller
{
    public function index()
    {
        return Certificate::latest()->get();
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'officer_id' => ['nullable', 'integer'],
            'officer_name' => ['required', 'string', 'max:120'],
            'title' => ['required', 'string', 'max:150'],
            'kind' => ['nullable', 'in:Certificado,Formação'],
            'description' => ['nullable', 'string'],
            'issued_by' => ['required', 'string', 'max:120'],
        ]);
        $data['kind'] = $data['kind'] ?? 'Certificado';

        $cert = Certificate::create($data);

        // Avisa o agente que recebeu um certificado/formação (tag dentro do cartão).
        $officer = isset($data['officer_id']) ? Officer::find($data['officer_id']) : null;
        $mention = $officer && $officer->discord_id ? [$officer->discord_id] : [];
        $notifier = app(DiscordNotifier::class);
        $fields = [];
        if ($f = $notifier->mentionField('Agente', $mention)) {
            $fields[] = $f;
        }
        app(Notifier::class)->toOfficer(
            Officer::find($cert->officer_id),
            'certificado', "{$cert->kind} emitido", $cert->title, 'efetivo');

        $notifier->send('agents', "{$cert->kind} emitido",
            "Foi-te emitido o {$cert->kind}: **{$cert->title}**.", $fields);

        return response()->json($cert, 201);
    }

    public function update(Request $request, Certificate $certificate)
    {
        $data = $request->validate([
            'title' => ['sometimes', 'string', 'max:150'],
            'kind' => ['sometimes', 'in:Certificado,Formação'],
            'description' => ['nullable', 'string'],
        ]);
        $certificate->update($data);

        return $certificate;
    }

    public function destroy(Certificate $certificate)
    {
        $certificate->delete();

        return response()->noContent();
    }
}
