<?php

namespace App\Http\Controllers;

use App\Models\CivilianVehicle;
use App\Models\ImpoundedVehicle;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CivilianVehicleController extends Controller
{
    /** Registo automóvel, com o número de apreensões de cada carro. */
    public function index(Request $request)
    {
        $query = CivilianVehicle::withCount('impounds')->with('owner:id,full_name,nss')->latest('id');

        if ($ownerId = $request->query('owner_id')) {
            $query->where('owner_id', $ownerId);
        }

        return $query->get();
    }

    /** Detalhe de um carro: dono e histórico de apreensões (mais recentes primeiro). */
    public function show(CivilianVehicle $civilianVehicle)
    {
        $civilianVehicle->load('owner:id,full_name,nss');

        $historico = $this->historico($civilianVehicle);
        $civilianVehicle->setRelation('impounds', $historico);
        $civilianVehicle->impounds_count = $historico->count();

        return $civilianVehicle;
    }

    /**
     * Todas as apreensões deste carro.
     *
     * Além das que estão ligadas por id, apanha as que ficaram sem ligação:
     * apreensões registadas antes de o carro entrar no registo automóvel, ou
     * com a matrícula escrita de outra maneira. Era por aí que o histórico
     * aparecia vazio e o contador voltava a zero.
     */
    private function historico(CivilianVehicle $car)
    {
        $ligadas = ImpoundedVehicle::where('vehicle_id', $car->id)->get();

        $soltas = ImpoundedVehicle::whereNull('vehicle_id')
            ->latest('impounded_at')
            ->limit(500)
            ->get()
            ->filter(fn ($i) => CivilianVehicle::normalizePlate($i->plate) === $car->plate);

        return $ligadas->concat($soltas)->sortByDesc('impounded_at')->values();
    }

    public function store(Request $request)
    {
        $data = $this->validated($request, null, semChapa: (bool) $request->boolean('no_plate'));
        $data['plate'] = $data['no_plate'] ?? false
            ? $this->marcadorSemChapa()
            : CivilianVehicle::normalizePlate($data['plate']);

        return response()->json(CivilianVehicle::create($data)->loadCount('impounds'), 201);
    }

    public function update(Request $request, CivilianVehicle $civilianVehicle)
    {
        $data = $this->validated($request, $civilianVehicle->id);
        if (isset($data['plate'])) {
            $data['plate'] = CivilianVehicle::normalizePlate($data['plate']);
        }
        $civilianVehicle->update($data);

        return $civilianVehicle->loadCount('impounds');
    }

    public function destroy(CivilianVehicle $civilianVehicle)
    {
        $civilianVehicle->delete();

        return response()->noContent();
    }

    /** @return array<string,mixed> */
    /**
     * O próprio cidadão regista o que é seu.
     *
     * O dono é sempre ele — não se regista um veículo em nome de outro — e o
     * motociclo sem chapa dispensa matrícula, ficando identificado pelo
     * modelo e pelo dono.
     */
    public function storeMine(Request $request)
    {
        $civil = $request->user();
        $data = $this->validated($request, null, semChapa: (bool) $request->boolean('no_plate'));

        $data['owner_id'] = $civil->id;
        $data['plate'] = $data['no_plate'] ?? false
            ? $this->marcadorSemChapa()
            : CivilianVehicle::normalizePlate($data['plate']);

        return response()->json(CivilianVehicle::create($data)->loadCount('impounds'), 201);
    }

    /** Os veículos do próprio cidadão. */
    public function mine(Request $request)
    {
        return CivilianVehicle::withCount('impounds')
            ->where('owner_id', $request->user()->id)
            ->latest('id')
            ->get();
    }

    /**
     * Sem chapa não há matrícula para guardar, mas a coluna existe e serve de
     * chave: usa-se um marcador legível, único por registo.
     */
    private function marcadorSemChapa(): string
    {
        return 'SEM-CHAPA-'.strtoupper(substr(bin2hex(random_bytes(3)), 0, 5));
    }

    private function validated(Request $request, ?int $id = null, bool $semChapa = false): array
    {
        $required = $id ? 'sometimes' : 'required';

        return $request->validate([
            // Um motociclo sem chapa não tem matrícula para validar.
            'plate' => [$semChapa ? 'nullable' : $required, 'string', 'max:20',
                Rule::unique('civilian_vehicles', 'plate')->ignore($id)],
            'kind' => ['nullable', 'in:'.CivilianVehicle::CARRO.','.CivilianVehicle::MOTOCICLO],
            // Só um motociclo pode circular sem chapa.
            'no_plate' => ['nullable', 'boolean', function ($attr, $value, $fail) use ($request) {
                if ($value && $request->input('kind') !== CivilianVehicle::MOTOCICLO) {
                    $fail('Só um motociclo pode ser registado sem chapa de matrícula.');
                }
            }],
            'make' => ['nullable', 'string', 'max:60'],
            'model' => ['nullable', 'string', 'max:60'],
            'color' => ['nullable', 'string', 'max:40'],
            'owner_id' => ['nullable', 'integer', 'exists:civilians,id'],
            'notes' => ['nullable', 'string', 'max:4000'],
        ]);
    }
}
