<?php

namespace App\Http\Controllers;

use App\Models\LegalProfessional;
use App\Services\Notifier;
use App\Support\Doj;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class LegalProfessionalController extends Controller
{
    public function index()
    {
        return LegalProfessional::latest()->get();
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'full_name' => ['required', 'string', 'max:120'],
            'bar_number' => ['required', 'string', 'max:40', 'unique:legal_professionals,bar_number'],
            'type' => ['required', Doj::regra()],
            'password' => ['required', 'string', 'min:4', 'max:120'],
        ]);
        $data['status'] = 'Pendente';

        $legal = LegalProfessional::create($data);

        app(Notifier::class)->toSupervision('legal', 'Membro do DOJ a aguardar validação',
            "{$legal->full_name} · {$legal->type} n.º {$legal->bar_number}", 'admin:legal');

        return response()->json($legal, 201);
    }

    /** Login de advogado/procurador (só "Válido"). */
    public function login(Request $request)
    {
        $data = $request->validate([
            'bar_number' => ['required', 'string'],
            'password' => ['required', 'string'],
        ]);

        $legal = LegalProfessional::where('bar_number', $data['bar_number'])->first();
        if (! $legal || ! $legal->password || ! Hash::check($data['password'], $legal->password)) {
            return response()->json(['message' => 'Credenciais inválidas.'], 401);
        }
        if ($legal->status !== 'Válido') {
            return response()->json(['message' => 'A conta ainda não foi validada pelo Comando.'], 403);
        }

        $token = $legal->createToken('legal')->plainTextToken;

        return response()->json(['ok' => true, 'legal' => $legal, 'token' => $token]);
    }

    /**
     * Estado e cargo de um membro do DOJ.
     *
     * O cargo muda-se aqui: no registo é o próprio que o indica, mas quem o
     * confirma — ou corrige, quando alguém é nomeado para outro lugar — é o
     * comando. O interessado fica a saber.
     */
    public function update(Request $request, LegalProfessional $legalProfessional)
    {
        $data = $request->validate([
            'status' => ['sometimes', 'in:Pendente,Válido,Rejeitado'],
            'type' => ['sometimes', Doj::regra()],
            'reviewed_by' => ['nullable', 'string', 'max:120'],
        ]);

        $cargoAntes = $legalProfessional->type;
        $legalProfessional->update($data);

        if (($data['type'] ?? $cargoAntes) !== $cargoAntes) {
            app(Notifier::class)->toSupervision('legal', 'Cargo alterado no DOJ',
                "{$legalProfessional->full_name}: {$cargoAntes} passou a {$legalProfessional->type}", 'admin:legal');
        }

        return $legalProfessional;
    }

    /** Reposição de password pelo comando (define 'dpva123' e obriga a mudar). */
    public function resetPassword(LegalProfessional $legalProfessional)
    {
        $legalProfessional->password = 'dpva123';
        $legalProfessional->must_change_password = true;
        $legalProfessional->save();

        return response()->json(['ok' => true]);
    }

    /** Mudança da própria password (profissional autenticado). A password atual só é pedida fora do primeiro acesso. */
    public function changePassword(Request $request)
    {
        $legal = $request->user();
        if (! $legal instanceof LegalProfessional) {
            return response()->json(['message' => 'Sem sessão jurídica.'], 403);
        }
        // No primeiro acesso (ou depois de uma reposição pelo Departamento) não se
        // pede a password atual: o utilizador acabou de a usar para entrar e
        // muitas vezes nem a escolheu — foi-lhe atribuída.
        $primeiroAcesso = (bool) $legal->must_change_password;

        $data = $request->validate([
            'current_password' => [$primeiroAcesso ? 'nullable' : 'required', 'string'],
            'password' => ['required', 'string', 'min:8', 'max:120', 'different:current_password'],
        ]);

        if (! $primeiroAcesso && ! Hash::check($data['current_password'], $legal->password)) {
            throw ValidationException::withMessages([
                'current_password' => 'A password atual não está correta.',
            ]);
        }

        $legal->password = $data['password'];
        $legal->must_change_password = false;
        $legal->save();

        return $legal;
    }
}
