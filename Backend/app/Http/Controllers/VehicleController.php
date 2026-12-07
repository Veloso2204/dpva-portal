<?php

namespace App\Http\Controllers;

use App\Models\Vehicle;
use App\Support\Ranks;
use Illuminate\Http\Request;

class VehicleController extends Controller
{
    public function index()
    {
        return Vehicle::orderBy('id')->get();
    }

    public function store(Request $request)
    {
        return response()->json(Vehicle::create($this->rules($request)), 201);
    }

    public function show(Vehicle $vehicle)
    {
        return $vehicle;
    }

    public function update(Request $request, Vehicle $vehicle)
    {
        $vehicle->update($this->rules($request));

        return $vehicle;
    }

    public function destroy(Vehicle $vehicle)
    {
        $vehicle->delete();

        return response()->noContent();
    }

    private function rules(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'unit' => ['required', 'string', 'max:120'],
            // Patente mínima para conduzir; vazio = qualquer uma (menos o
            // provisório, que nunca conduz viaturas do departamento).
            'min_rank' => ['nullable', 'string', 'max:60', 'in:'.implode(',', array_diff(Ranks::ORDER, [Ranks::PROVISIONAL]))],
            'category' => ['required', 'string', 'max:60'],
            'top_speed' => ['required', 'integer', 'min:0', 'max:1000'],
            'operation' => ['required', 'string', 'max:150'],
            'crew' => ['required', 'integer', 'min:1', 'max:50'],
            'description' => ['nullable', 'string'],
            'accent' => ['nullable', 'string', 'max:20'],
            'photo_url' => ['nullable', 'string'],
        ]);
    }
}
