<?php

namespace App\Http\Controllers;

use App\Models\CivilianVehicle;
use App\Models\ImpoundedVehicle;
use App\Services\DiscordNotifier;
use App\Services\Notifier;
use App\Support\Civilians;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class ImpoundedVehicleController extends Controller
{
    public function index()
    {
        return ImpoundedVehicle::latest('impounded_at')->get();
    }

    public function store(Request $request)
    {
        $data = $this->rules($request);

        // Dono ainda não registado? Fica registado com o nome e o NSS escritos aqui.
        if ($civil = Civilians::garantir($data['owner_nss'] ?? null, $data['owner_name'] ?? null, $request->user())) {
            $data['owner_id'] = $civil->id;
            $data['owner_name'] = $data['owner_name'] ?: $civil->full_name;
        }

        $data['vehicle_id'] = $this->registerVehicle($data)?->id;
        $vehicle = ImpoundedVehicle::create($data);

        $fields = [
            ['name' => 'Viatura', 'value' => "{$data['make']} {$data['model']} · {$data['plate']}", 'inline' => false],
            ['name' => 'Motivo', 'value' => $data['reason'], 'inline' => false],
            ['name' => 'Agente', 'value' => $data['officer'], 'inline' => true],
        ];
        if (! empty($data['owner_name'])) {
            $fields[] = ['name' => 'Dono', 'value' => $data['owner_name'].(! empty($data['owner_nss']) ? " (NSS {$data['owner_nss']})" : ''), 'inline' => true];
        }
        app(Notifier::class)->toSupervision('apreensao', 'Novo veículo apreendido',
            "{$data['make']} {$data['model']} · {$data['plate']}", 'impounds');

        $messageId = app(DiscordNotifier::class)->send('impounds', 'Novo veículo apreendido', '', $fields);
        if ($messageId) {
            $vehicle->forceFill(['discord_message_id' => $messageId])->save();
        }

        return response()->json($vehicle, 201);
    }

    public function show(ImpoundedVehicle $impoundedVehicle)
    {
        return $impoundedVehicle;
    }

    public function update(Request $request, ImpoundedVehicle $impoundedVehicle)
    {
        $impoundedVehicle->update($this->rules($request));

        return $impoundedVehicle;
    }

    public function destroy(ImpoundedVehicle $impoundedVehicle)
    {
        app(DiscordNotifier::class)->deleteMessage('impounds', $impoundedVehicle->discord_message_id);
        $impoundedVehicle->delete();

        return response()->noContent();
    }

    /**
     * Garante que a matrícula existe no registo automóvel e devolve o carro.
     *
     * Se o carro ainda não tiver dono, fica atribuído ao civil envolvido nesta
     * apreensão — é assim que um carro "sem dono conhecido" passa a ter um.
     * Um carro que já tenha dono nunca muda de mãos por causa de uma apreensão.
     *
     * @param  array<string,mixed>  $data
     */
    private function registerVehicle(array $data): ?CivilianVehicle
    {
        $plate = CivilianVehicle::normalizePlate($data['plate'] ?? null);
        if ($plate === '') {
            return null;
        }

        $car = CivilianVehicle::firstOrNew(['plate' => $plate]);

        // Marca/modelo/cor: preenche o que ainda estiver em branco.
        foreach (['make', 'model', 'color'] as $field) {
            if (blank($car->{$field}) && filled($data[$field] ?? null)) {
                $car->{$field} = $data[$field];
            }
        }

        if (! $car->owner_id && ! empty($data['owner_id'])) {
            $car->owner_id = $data['owner_id'];
        }

        $car->save();

        return $car;
    }

    private function rules(Request $request): array
    {
        $data = $request->validate([
            'make' => ['required', 'string', 'max:60'],
            'model' => ['required', 'string', 'max:60'],
            'plate' => ['required', 'string', 'max:20'],
            'color' => ['required', 'string', 'max:40'],
            'reason' => ['required', 'string'],
            'seats' => ['required', 'integer', 'min:1', 'max:60'],
            'officer' => ['required', 'string', 'max:120'],
            'impounded_at' => ['required', 'date'],
            'release_at' => ['required', 'date'],
            'owner_id' => ['nullable', 'exists:civilians,id'],
            'owner_name' => ['nullable', 'string', 'max:120'],
            'owner_nss' => ['nullable', 'string', 'max:40'],
        ]);

        // Regra: libertação só é permitida no mínimo 3 dias após a apreensão.
        $minRelease = Carbon::parse($data['impounded_at'])->addDays(3);
        if (Carbon::parse($data['release_at'])->lt($minRelease)) {
            $data['release_at'] = $minRelease;
        }

        return $data;
    }
}
