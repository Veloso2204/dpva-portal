<?php

namespace App\Http\Controllers;

use App\Models\MopSection;
use Illuminate\Http\Request;

class MopSectionController extends Controller
{
    public function index()
    {
        return MopSection::orderBy('position')->orderBy('id')->get();
    }

    public function store(Request $request)
    {
        return response()->json(MopSection::create($this->rules($request)), 201);
    }

    public function update(Request $request, MopSection $mopSection)
    {
        $mopSection->update($this->rules($request));

        return $mopSection;
    }

    public function destroy(MopSection $mopSection)
    {
        $mopSection->delete();

        return response()->noContent();
    }

    private function rules(Request $request): array
    {
        return $request->validate([
            'position' => ['nullable', 'integer', 'min:0'],
            'title' => ['required', 'string', 'max:200'],
            'body' => ['nullable', 'string'],
        ]);
    }
}
