<?php

namespace App\Http\Controllers;

use App\Models\CommCode;
use Illuminate\Http\Request;

class CommCodeController extends Controller
{
    public function index()
    {
        return CommCode::orderBy('position')->orderBy('id')->get();
    }

    public function store(Request $request)
    {
        return response()->json(CommCode::create($this->rules($request)), 201);
    }

    public function update(Request $request, CommCode $commCode)
    {
        $commCode->update($this->rules($request));

        return $commCode;
    }

    public function destroy(CommCode $commCode)
    {
        $commCode->delete();

        return response()->noContent();
    }

    private function rules(Request $request): array
    {
        return $request->validate([
            'position' => ['nullable', 'integer', 'min:0'],
            'category' => ['required', 'string', 'max:80'],
            'code' => ['required', 'string', 'max:40'],
            'meaning' => ['required', 'string', 'max:200'],
        ]);
    }
}
