<?php

namespace App\Http\Controllers;

use App\Models\Officer;
use App\Models\PasswordResetRequest;
use App\Services\Notifier;
use Illuminate\Http\Request;

class PasswordResetRequestController extends Controller
{
    public function index()
    {
        return PasswordResetRequest::latest()->get();
    }

    /** Pedido público feito por um agente que perdeu a password. */
    public function store(Request $request)
    {
        $data = $request->validate([
            'username' => ['required', 'string', 'max:60'],
        ]);

        $officer = Officer::where('username', $data['username'])->first();
        // Não revela se o utilizador existe; regista sempre o pedido.
        $req = PasswordResetRequest::create([
            'username' => $data['username'],
            'officer_name' => $officer->name ?? $data['username'],
            'status' => 'Pendente',
        ]);

        app(Notifier::class)->toSupervision('password', 'Novo pedido de reposição de password',
            $req->officer_name, 'admin:resets');

        return response()->json($req, 201);
    }

    /** A chefia aprova/rejeita. Ao aprovar, define uma password temporária. */
    public function update(Request $request, PasswordResetRequest $passwordResetRequest)
    {
        $data = $request->validate([
            'status' => ['required', 'in:Pendente,Aprovado,Rejeitado'],
            'handled_by' => ['nullable', 'string', 'max:120'],
            'new_password' => ['nullable', 'string', 'min:4', 'max:120'],
        ]);

        if ($data['status'] === 'Aprovado') {
            $officer = Officer::where('username', $passwordResetRequest->username)->first();
            if ($officer && ! empty($data['new_password'])) {
                $officer->password = $data['new_password']; // hashed
                $officer->must_change_password = true;      // obrigado a mudar no próximo login
                $officer->save();
            }
        }

        $passwordResetRequest->update([
            'status' => $data['status'],
            'handled_by' => $data['handled_by'] ?? $request->user()?->name,
        ]);

        return response()->json($passwordResetRequest);
    }
}
