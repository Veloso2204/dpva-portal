<?php

namespace App\Http\Controllers;

use App\Models\AgentAsset;
use Illuminate\Http\Request;

class AgentAssetController extends Controller
{
    public function index()
    {
        return AgentAsset::latest('id')->limit(1000)->get();
    }

    public function store(Request $request)
    {
        $data = $this->validateAsset($request);

        return response()->json(AgentAsset::create($data), 201);
    }

    public function update(Request $request, AgentAsset $agentAsset)
    {
        $data = $this->validateAsset($request);
        $agentAsset->update($data);

        return $agentAsset;
    }

    public function destroy(AgentAsset $agentAsset)
    {
        $agentAsset->delete();

        return response()->noContent();
    }

    private function validateAsset(Request $request): array
    {
        return $request->validate([
            'officer_id' => ['nullable', 'integer'],
            'officer_name' => ['required', 'string', 'max:120'],
            'kind' => ['required', 'in:Veículo,Arma,Equipamento'],
            'buyer' => ['required', 'in:Agente,Departamento'],
            'purchase_date' => ['nullable', 'date'],
            'status' => ['required', 'in:Ativo,Roubado,Perdido'],
            'model' => ['nullable', 'string', 'max:120'],
            'plate' => ['nullable', 'string', 'max:20'],
            'unit' => ['nullable', 'string', 'max:60'],
            'weapon_class' => ['nullable', 'in:I,II,III'],
            'serial' => ['nullable', 'string', 'max:60'],
            'gear_type' => ['nullable', 'string', 'max:60'],
        ]);
    }
}
