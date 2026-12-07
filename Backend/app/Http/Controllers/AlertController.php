<?php

namespace App\Http\Controllers;

use App\Models\AlertState;
use Illuminate\Http\Request;

class AlertController extends Controller
{
    public function show()
    {
        return AlertState::latest('id')->firstOrCreate([], [
            'level' => 'VERDE',
            'message' => 'Sem incidentes reportados.',
            'updated_by' => 'Sistema',
        ]);
    }

    public function update(Request $request)
    {
        $data = $request->validate([
            'level' => ['required', 'in:VERDE,AMARELO,VERMELHO'],
            'message' => ['nullable', 'string'],
            'updated_by' => ['nullable', 'string', 'max:120'],
        ]);

        // Mantém histórico: cada alteração cria um novo registo; o mais recente é o ativo.
        return response()->json(AlertState::create($data), 201);
    }
}
