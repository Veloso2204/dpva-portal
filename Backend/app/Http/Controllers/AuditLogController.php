<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Support\Auditoria;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class AuditLogController extends Controller
{
    /** Dias de histórico (AUDIT_RETENTION_DAYS; por omissão 30). */
    public static function retencao(): int
    {
        return max(1, (int) config('auditoria.dias', 30));
    }

    /**
     * Registo de atividade, paginado e filtrado no servidor.
     *
     * Filtros: q (texto livre), action, entity, actor_type, actor_id,
     * entity_id, request_id (todas as linhas de uma ação), from, to (datas).
     * O corte pela validade é feito aqui para ter efeito imediato, mesmo que a
     * limpeza das linhas ainda não tenha corrido (ver `audit:prune`).
     */
    public function index(Request $request)
    {
        $f = $request->validate([
            'q' => ['nullable', 'string', 'max:120'],
            'action' => ['nullable', 'string', 'max:60'],
            'entity' => ['nullable', 'string', 'max:120'],
            'actor_type' => ['nullable', 'in:agente,civil,foro,visitante,sistema'],
            'actor_id' => ['nullable', 'integer'],
            'entity_id' => ['nullable', 'string', 'max:40'],
            'request_id' => ['nullable', 'string', 'max:36'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
            'per_page' => ['nullable', 'integer', 'in:10,25,50,100'],
        ]);

        $query = AuditLog::where('created_at', '>=', now()->subDays(self::retencao()))
            ->when($f['action'] ?? null, fn ($q, $v) => $q->where('action', $v))
            ->when($f['entity'] ?? null, fn ($q, $v) => $q->where('entity', $v))
            ->when($f['actor_type'] ?? null, fn ($q, $v) => $q->where('actor_type', $v))
            ->when($f['actor_id'] ?? null, fn ($q, $v) => $q->where('actor_id', $v))
            ->when($f['entity_id'] ?? null, fn ($q, $v) => $q->where('entity_id', $v))
            ->when($f['request_id'] ?? null, fn ($q, $v) => $q->where('request_id', $v))
            ->when($f['from'] ?? null, fn ($q, $v) => $q->where('created_at', '>=', $v))
            ->when($f['to'] ?? null, fn ($q, $v) => $q->where('created_at', '<=', Carbon::parse($v)->endOfDay()))
            ->when($f['q'] ?? null, function ($q, $v) {
                $termo = '%'.mb_strtolower($v).'%';
                $q->where(fn ($w) => $w
                    ->whereRaw('LOWER(actor) LIKE ?', [$termo])
                    ->orWhereRaw('LOWER(entity_label) LIKE ?', [$termo])
                    ->orWhereRaw('LOWER(detail) LIKE ?', [$termo])
                    ->orWhere('ip', 'like', "%{$v}%"));
            })
            ->latest('id');

        $pagina = $query->paginate($f['per_page'] ?? 25);

        return response()->json([
            'data' => $pagina->items(),
            'total' => $pagina->total(),
            'page' => $pagina->currentPage(),
            'last_page' => $pagina->lastPage(),
            'per_page' => $pagina->perPage(),
            'retention_days' => self::retencao(),
            // Opções dos filtros: o que existe no período guardado.
            'actions' => AuditLog::where('created_at', '>=', now()->subDays(self::retencao()))
                ->distinct()->orderBy('action')->pluck('action'),
            'entities' => AuditLog::where('created_at', '>=', now()->subDays(self::retencao()))
                ->distinct()->orderBy('entity')->pluck('entity'),
            'fields' => Auditoria::nomesDosCampos(),
        ]);
    }

    /**
     * Registo enviado pelo portal (ações que só o browser vê).
     *
     * Quem fez vem sempre da sessão no servidor — o que o browser disser sobre
     * o autor é ignorado.
     */
    public function store(Request $request)
    {
        $data = $request->validate([
            'action' => ['required', 'string', 'max:40'],
            'entity' => ['required', 'string', 'max:60'],
            'detail' => ['nullable', 'string', 'max:1000'],
        ]);

        Auditoria::registar($data['action'], $data['entity'], $data['detail'] ?? null);

        return response()->json(['ok' => true], 201);
    }
}
