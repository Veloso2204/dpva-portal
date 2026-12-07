<?php

namespace App\Http\Controllers;

use App\Models\Appointment;
use App\Models\Civilian;
use App\Models\CivilianVehicle;
use App\Models\Complaint;
use App\Models\ImpoundedVehicle;
use App\Models\Officer;
use App\Models\RecruitmentApplication;
use App\Services\DiscordNotifier;
use App\Services\Notifier;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class CivilianController extends Controller
{
    public function index()
    {
        return Civilian::latest()->get();
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'full_name' => ['required', 'string', 'max:120'],
            'nss' => ['required', 'string', 'max:40', 'unique:civilians,nss'],
            'password' => ['required', 'string', 'min:4', 'max:120'],
        ]);
        $data['status'] = 'Pendente';

        $civil = Civilian::create($data);

        // Guarda o ID da mensagem "a aguardar" para a poder apagar quando for aceite.
        app(Notifier::class)->toSupervision('civil', 'Novo civil a aguardar validação',
            "{$civil->full_name} · NSS {$civil->nss}", 'admin:civilians');

        $messageId = app(DiscordNotifier::class)->send('civilians', 'Novo civil a aguardar validação',
            'Aguarda aprovação do comando no portal.', [
                ['name' => 'Nome', 'value' => $civil->full_name, 'inline' => true],
                ['name' => 'NSS', 'value' => $civil->nss, 'inline' => true],
            ]);
        if ($messageId) {
            $civil->forceFill(['discord_message_id' => $messageId])->save();
        }

        return response()->json($civil, 201);
    }

    /**
     * Registo de civil por um agente.
     *
     * De Agente I para cima qualquer agente pode registar; o que a supervisão
     * regista fica logo válido, o resto fica a aguardar validação — o cidadão
     * só consegue entrar no portal depois de alguém confirmar que existe.
     */
    public function storeByOfficer(Request $request)
    {
        $officer = $request->user();
        if (! $officer || $officer->is_provisional || $officer->rank === 'Agente Provisório') {
            abort(403, 'Só a partir de Agente I é possível registar civis.');
        }

        $data = $request->validate([
            'full_name' => ['required', 'string', 'max:120'],
            'nss' => ['required', 'string', 'max:40', 'unique:civilians,nss'],
            'birth_date' => ['nullable', 'date', 'before:today'],
            'phone' => ['nullable', 'string', 'max:40'],
            'photo_url' => ['nullable', 'string', 'max:2000'],
        ]);
        $data['password'] = 'civil123';
        $data['must_change_password'] = true;
        $data['registered_by'] = $officer->id;

        if ($officer->isSupervision()) {
            $data['status'] = 'Válido';
            $data['reviewed_by'] = $officer->name;
        } else {
            $data['status'] = 'Pendente';
        }

        $civil = Civilian::create($data);

        if ($civil->status === 'Pendente') {
            app(Notifier::class)->toSupervision('civil', 'Civil a aguardar validação',
                "{$civil->full_name} · NSS {$civil->nss} — registado por {$officer->name}", 'admin:civilians');
        }

        return response()->json($civil, 201);
    }

    /**
     * O cidadão atualiza a sua própria ficha.
     *
     * Só o que é dele: foto, telemóvel e data de nascimento. O nome e o NSS
     * identificam-no perante o departamento e mudam-se no balcão.
     */
    public function updateMe(Request $request)
    {
        $civil = $request->user();

        $data = $request->validate([
            'birth_date' => ['nullable', 'date', 'before:today'],
            'phone' => ['nullable', 'string', 'max:40'],
            'photo_url' => ['nullable', 'string', 'max:4000000'],
        ]);

        $civil->update($data);

        return $civil->fresh();
    }

    /** Login de cidadão (conta própria). Só cidadãos "Válido" podem entrar. */
    public function login(Request $request)
    {
        $data = $request->validate([
            'nss' => ['required', 'string'],
            'password' => ['required', 'string'],
        ]);

        $civil = Civilian::where('nss', $data['nss'])->first();

        if (! $civil || ! $civil->password || ! Hash::check($data['password'], $civil->password)) {
            return response()->json(['message' => 'Credenciais inválidas.'], 401);
        }
        // O cidadão por validar entra na mesma: é no portal dele que gera o
        // código de validação presencial. O que pode fazer lá dentro é que é
        // limitado — as rotas do portal exigem a conta validada.
        if (! in_array($civil->status, ['Válido', 'Pendente'], true)) {
            return response()->json(['message' => 'A tua conta não tem acesso ao portal.'], 403);
        }

        $token = $civil->createToken('civilian')->plainTextToken;

        return response()->json(['ok' => true, 'civilian' => $civil, 'token' => $token]);
    }

    /** Reposição de password pelo comando (define 'dpva123' e obriga a mudar). */
    public function resetPassword(Civilian $civilian)
    {
        $civilian->password = 'dpva123';
        $civilian->must_change_password = true;
        $civilian->save();

        return response()->json(['ok' => true]);
    }

    /** Mudança da própria password (cidadão autenticado). A password atual só é pedida fora do primeiro acesso. */
    public function changePassword(Request $request)
    {
        $civil = $request->user();
        if (! $civil instanceof Civilian) {
            return response()->json(['message' => 'Sem sessão de cidadão.'], 403);
        }
        // No primeiro acesso (ou depois de uma reposição pelo Departamento) não se
        // pede a password atual: o utilizador acabou de a usar para entrar e
        // muitas vezes nem a escolheu — foi-lhe atribuída.
        $primeiroAcesso = (bool) $civil->must_change_password;

        $data = $request->validate([
            'current_password' => [$primeiroAcesso ? 'nullable' : 'required', 'string'],
            'password' => ['required', 'string', 'min:8', 'max:120', 'different:current_password'],
        ]);

        if (! $primeiroAcesso && ! Hash::check($data['current_password'], $civil->password)) {
            throw ValidationException::withMessages([
                'current_password' => 'A password atual não está correta.',
            ]);
        }

        $civil->password = $data['password'];
        $civil->must_change_password = false;
        $civil->save();

        return $civil;
    }

    public function show(Civilian $civilian)
    {
        return $civilian;
    }

    public function update(Request $request, Civilian $civilian)
    {
        $data = $request->validate([
            'full_name' => ['sometimes', 'string', 'max:120'],
            'nss' => ['sometimes', 'string', 'max:40', Rule::unique('civilians', 'nss')->ignore($civilian->id)],
            'status' => ['sometimes', 'in:Pendente,Válido,Rejeitado'],
            'reviewed_by' => ['nullable', 'string', 'max:120'],
            // Perfil (preenchido mais tarde, nos detalhes do civil)
            'birth_date' => ['nullable', 'date', 'before:today'],
            'phone' => ['nullable', 'string', 'max:40'],
            'photo_url' => ['nullable', 'string', 'max:2000'],
        ]);

        $wasPending = $civilian->status === 'Pendente';
        $civilian->update($data);

        // Quem registou o civil fica a saber o que a supervisão decidiu.
        $novoEstado = $data['status'] ?? null;
        if ($wasPending && in_array($novoEstado, ['Válido', 'Rejeitado'], true) && $civilian->registered_by) {
            $aceite = $novoEstado === 'Válido';
            app(Notifier::class)->toOfficer(
                Officer::find($civilian->registered_by),
                'civil',
                $aceite ? 'Civil validado' : 'Registo de civil rejeitado',
                "{$civilian->full_name} · NSS {$civilian->nss}",
                'civis');
        }

        // Ao aceitar um civil pendente: apaga a mensagem "a aguardar" e publica "aceite".
        if ($wasPending && ($data['status'] ?? null) === 'Válido') {
            $notifier = app(DiscordNotifier::class);
            $notifier->deleteMessage('civilians', $civilian->discord_message_id);
            $fields = [
                ['name' => 'Nome', 'value' => $civilian->full_name, 'inline' => true],
                ['name' => 'NSS', 'value' => $civilian->nss, 'inline' => true],
            ];
            if (! empty($data['reviewed_by'])) {
                $fields[] = ['name' => 'Validado por', 'value' => $data['reviewed_by'], 'inline' => false];
            }
            $notifier->send('civilians', 'Civil aceite ✅', '', $fields, DiscordNotifier::GREEN);
            $civilian->forceFill(['discord_message_id' => null])->save();
        }

        return $civilian;
    }

    /**
     * O que fica afetado se este civil for apagado.
     *
     * As chaves estrangeiras são todas `nullOnDelete`, por isso apagar nunca
     * rebenta — mas deixa registos sem dono. Isto deixa o comando decidir com
     * conhecimento de causa antes de confirmar.
     */
    public function related(Civilian $civilian): array
    {
        return [
            'vehicles' => CivilianVehicle::where('owner_id', $civilian->id)->count(),
            'complaints' => Complaint::where('civilian_id', $civilian->id)
                ->orWhere('nss', $civilian->nss)->count(),
            'impounds' => ImpoundedVehicle::where('owner_id', $civilian->id)
                ->orWhere('owner_nss', $civilian->nss)->count(),
            'appointments' => Appointment::where('nss', $civilian->nss)->count(),
            'applications' => RecruitmentApplication::where('civilian_id', $civilian->id)
                ->orWhere('nss', $civilian->nss)->count(),
        ];
    }

    /**
     * Apaga o civil. As provas (queixas, apreensões, incidentes) ficam, porque
     * guardam cópia do nome e do NSS; os carros ficam sem dono e podem ser
     * reatribuídos depois.
     */
    public function destroy(Civilian $civilian)
    {
        $resumo = $this->related($civilian);

        DB::transaction(function () use ($civilian) {
            // As candidaturas guardam civilian_id sem chave estrangeira — sem isto
            // ficariam a apontar para um civil que já não existe.
            RecruitmentApplication::where('civilian_id', $civilian->id)
                ->update(['civilian_id' => null]);

            // A mensagem do Discord "a aguardar validação" deixa de fazer sentido.
            app(DiscordNotifier::class)->deleteMessage('civilians', $civilian->discord_message_id);

            $civilian->delete();
        });

        return response()->json(['ok' => true, 'affected' => $resumo]);
    }
}
