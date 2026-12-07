<?php

namespace App\Http\Controllers;

use App\Models\AbsenceRequest;
use App\Models\AgentAsset;
use App\Models\Appointment;
use App\Models\Bodycam;
use App\Models\Certificate;
use App\Models\Civilian;
use App\Models\CivilianMeeting;
use App\Models\CivilianVehicle;
use App\Models\CoercionMeasure;
use App\Models\CommCode;
use App\Models\Complaint;
use App\Models\EventRequest;
use App\Models\ExamRequest;
use App\Models\ImpoundedVehicle;
use App\Models\LegalProfessional;
use App\Models\LegalRequest;
use App\Models\MopSection;
use App\Models\Officer;
use App\Models\RecruitmentApplication;
use App\Models\TrainingEvent;
use App\Models\TrainingReport;
use App\Models\UniformEntry;
use App\Models\Warrant;
use Illuminate\Http\Request;

class BootstrapController extends Controller
{
    /**
     * Devolve as coleções necessárias ao arranque do frontend numa só resposta.
     *
     * O conteúdo depende do tipo de conta: um agente recebe tudo, um cidadão
     * recebe apenas os seus processos e um profissional do foro apenas os
     * pedidos que lhe dizem respeito. Antes, qualquer sessão recebia a base de
     * dados inteira.
     *
     * Com `?only=complaints,applications` devolve só essas coleções — é assim
     * que o tempo real relê o que mudou, com as mesmas regras de quem vê o quê.
     * Cada coleção é uma função: só se consulta a base de dados do que se pede.
     */
    public function index(Request $request)
    {
        $user = $request->user();

        $colecoes = match (true) {
            $user instanceof Officer => $this->forOfficer($user),
            $user instanceof Civilian => $this->forCivilian($user),
            $user instanceof LegalProfessional => $this->forLegal($user),
            default => [],
        };

        $pedidas = array_filter(explode(',', (string) $request->query('only', '')));
        $chaves = $pedidas ? array_intersect($pedidas, self::CHAVES) : self::CHAVES;

        $payload = [];
        foreach ($chaves as $chave) {
            $payload[$chave] = isset($colecoes[$chave]) ? ($colecoes[$chave])() : [];
        }

        return response()->json($payload);
    }

    /** Todas as chaves esperadas pelo frontend (vazias quando a conta não as vê). */
    private const CHAVES = [
        'officers', 'reports', 'civilians', 'complaints', 'impounds', 'appointments',
        'legals', 'legalRequests', 'assets', 'applications', 'trainingEvents', 'civilianVehicles',
        'mopSections', 'uniformEntries', 'commCodes', 'absences',
        'certificates', 'examRequests', 'bodycams', 'coercionMeasures', 'warrants',
        'civilianMeetings', 'eventRequests',
    ];

    /**
     * Agentes: acesso completo às coleções internas.
     *
     * @return array<string, \Closure>
     */
    private function forOfficer(Officer $officer): array
    {
        return [
            'officers' => fn () => Officer::orderBy('id')->get(),
            'reports' => fn () => TrainingReport::active()->latest('date')->get(),
            'civilians' => fn () => Civilian::latest()->get(),
            'complaints' => fn () => Complaint::latest()->get(),
            'impounds' => fn () => ImpoundedVehicle::latest('impounded_at')->get(),
            'civilianVehicles' => fn () => CivilianVehicle::withCount('impounds')->latest('id')->get(),
            'appointments' => fn () => Appointment::latest('scheduled_at')->get(),
            'legals' => fn () => LegalProfessional::latest()->get(),
            'legalRequests' => fn () => LegalRequest::latest()->get(),
            'assets' => fn () => AgentAsset::latest('id')->limit(1000)->get(),
            // Candidaturas sem os ficheiros base64 embutidos (pesados) — só flags de existência.
            // Os ficheiros carregam-se à parte (endpoint show) quando o comando os abre.
            // Candidaturas: dados pessoais de quem se candidata — só a supervisão.
            'applications' => fn () => $officer->isSupervision()
                ? RecruitmentApplication::latest()->get()->map(fn ($a) => $a->semFicheiros())
                : [],
            'trainingEvents' => fn () => TrainingEvent::orderBy('scheduled_at')->get(),
            'mopSections' => fn () => MopSection::orderBy('position')->get(),
            'uniformEntries' => fn () => UniformEntry::orderBy('position')->get(),
            'commCodes' => fn () => CommCode::orderBy('position')->get(),
            'absences' => fn () => AbsenceRequest::latest()->get(),
            // Bodycams: a regra de quem vê o quê vive no próprio modelo.
            'bodycams' => fn () => Bodycam::visibleTo($officer)->latest('id')->get(),
            'certificates' => fn () => Certificate::latest()->get(),
            'examRequests' => fn () => ExamRequest::latest()->get(),
            'coercionMeasures' => fn () => CoercionMeasure::latest()->limit(300)->get(),
            'civilianMeetings' => fn () => CivilianMeeting::latest('preferred_at')->limit(200)->get(),
            'eventRequests' => fn () => EventRequest::latest('id')->limit(200)->get(),
            // Mandados: a supervisão vê todos, o agente os seus.
            'warrants' => fn () => Warrant::latest('id')
                ->when(! $officer->isSupervision(), fn ($q) => $q->where('officer_id', $officer->id))
                ->limit(200)->get(),
        ];
    }

    /**
     * Cidadãos: apenas as suas viaturas, queixas, marcações e candidaturas.
     *
     * @return array<string, \Closure>
     */
    private function forCivilian(Civilian $civil): array
    {
        $impounds = fn () => ImpoundedVehicle::where('owner_nss', $civil->nss)->latest('impounded_at')->get();

        return [
            // O efetivo é público: o cidadão continua a poder consultá-lo com
            // sessão iniciada, como faz qualquer visitante do site.
            'officers' => fn () => $this->publicRoster(),
            'impounds' => $impounds,
            'appointments' => fn () => Appointment::whereIn('impound_id', $impounds()->pluck('id'))
                ->orWhere('nss', $civil->nss)
                ->latest('scheduled_at')
                ->get(),
            'civilianVehicles' => fn () => CivilianVehicle::withCount('impounds')
                ->where('owner_id', $civil->id)
                ->latest('id')
                ->get(),
            // As suas medidas de coação: é por aqui que acompanha o prazo.
            'coercionMeasures' => fn () => CoercionMeasure::where('civilian_id', $civil->id)
                ->orWhere('nss', $civil->nss)
                ->latest()
                ->get(),
            'civilianMeetings' => fn () => CivilianMeeting::where('civilian_id', $civil->id)
                ->latest('preferred_at')
                ->get(),
            'eventRequests' => fn () => EventRequest::where('civilian_id', $civil->id)
                ->latest('id')
                ->get(),
            'complaints' => fn () => Complaint::where('civilian_id', $civil->id)
                ->orWhere('nss', $civil->nss)
                ->latest()
                ->get(),
            'applications' => fn () => RecruitmentApplication::where('civilian_id', $civil->id)
                ->orWhere('nss', $civil->nss)
                ->latest()
                ->get()
                ->map(fn ($a) => $a->semFicheiros()),
        ];
    }

    /**
     * Profissionais do foro: os pedidos do seu tipo (ou que já aceitaram), as
     * reuniões em que participam e o arsenal do departamento.
     *
     * @return array<string, \Closure>
     */
    private function forLegal(LegalProfessional $legal): array
    {
        return [
            'officers' => fn () => $this->publicRoster(),
            'legalRequests' => fn () => LegalRequest::where('type_needed', $legal->type)
                ->orWhere('handled_by', $legal->full_name)
                ->latest()
                ->get(),
            'trainingEvents' => fn () => TrainingEvent::where('kind', 'Reunião')
                ->orderBy('scheduled_at')
                ->get()
                ->filter(fn ($e) => in_array($legal->bar_number, (array) ($e->legal_participants ?? []), true))
                ->values(),
            // Arsenal: armas e equipamento (sem viaturas), visível ao procurador.
            'assets' => fn () => AgentAsset::where('kind', '!=', 'Veículo')->latest('id')->limit(1000)->get(),
            // Medidas de coação: o foro acompanha quem tem de se apresentar.
            'coercionMeasures' => fn () => CoercionMeasure::latest()->limit(300)->get(),
        ];
    }

    /** O efetivo como o site o mostra a quem não é agente — sem credenciais. */
    private function publicRoster()
    {
        return Officer::orderBy('id')->get()
            ->makeHidden(['username', 'email', 'must_change_password', 'role']);
    }
}
