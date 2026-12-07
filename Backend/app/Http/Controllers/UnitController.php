<?php

namespace App\Http\Controllers;

use App\Models\Unit;
use Illuminate\Http\Request;

class UnitController extends Controller
{
    public function index()
    {
        return Unit::orderBy('id')->get();
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:60', 'unique:units,name'],
            'hidden' => ['boolean'],
        ]);

        return response()->json(Unit::create($data), 201);
    }

    public function update(Request $request, Unit $unit)
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:60', 'unique:units,name,'.$unit->id],
            'hidden' => ['boolean'],
        ]);
        $unit->update($data);

        return $unit;
    }

    public function destroy(Unit $unit)
    {
        $unit->delete();

        return response()->noContent();
    }
}
