<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Pedido de apoio jurídico feito por um agente.
 *
 * Leva o processo consigo: o detido, o relatório ou incidente que lhe deu
 * origem, os crimes imputados e — quando o detido tem advogado privado — quem
 * é, para ser esse a ser chamado, e não o cargo inteiro.
 */
class LegalRequest extends Model
{
    use AvisaAlteracoes;

    /** O que se pede. */
    public const TIPOS = [
        'Advogado',
        'Procurador',
        'Ambos',
        'Advogado privado',
        'Advogado privado e Procurador',
    ];

    public const KINDS = ['Relatório', 'Incidente'];

    protected $fillable = [
        'officer_id', 'officer_name', 'reference', 'type_needed', 'subject', 'details',
        'status', 'handled_by',
        'detainee_name', 'detainee_nss', 'detainee_id',
        'record_kind', 'record_ref', 'articles',
        'private_lawyer_id', 'private_lawyer_name',
    ];

    protected $casts = ['articles' => 'array'];

    protected $with = ['messages'];

    public function messages(): HasMany
    {
        return $this->hasMany(LegalRequestMessage::class)->orderBy('id');
    }

    /** Identificador público do pedido: AJ-2026-0001. */
    public static function nextReference(): string
    {
        $ano = now()->year;

        return sprintf('AJ-%d-%04d', $ano, self::where('reference', 'like', "AJ-{$ano}-%")->count() + 1);
    }

    /** O pedido envolve o advogado privado do detido. */
    public function comAdvogadoPrivado(): bool
    {
        return str_starts_with((string) $this->type_needed, 'Advogado privado');
    }

    /** O pedido chama um procurador. */
    public function pedeProcurador(): bool
    {
        return in_array($this->type_needed, ['Procurador', 'Ambos', 'Advogado privado e Procurador'], true);
    }

    /** O pedido chama um advogado do quadro (não o privado do detido). */
    public function pedeAdvogado(): bool
    {
        return in_array($this->type_needed, ['Advogado', 'Ambos'], true);
    }

    /** Tempo real — Pedidos jurídicos: os agentes e o foro. */
    public function avisoTempoReal(): array
    {
        return ['legalRequests', [TempoReal::AGENTES, TempoReal::FORO]];
    }
}
