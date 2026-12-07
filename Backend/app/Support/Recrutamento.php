<?php

namespace App\Support;

use App\Models\Setting;
use Illuminate\Support\Carbon;

/**
 * Janela de candidaturas ao departamento.
 *
 * O recrutamento abre por um período e fecha-se sozinho no fim — sem depender
 * de alguém se lembrar de o desligar, e sem agendador: a data é verificada
 * sempre que se pergunta pelo estado, e é aí que o fecho fica gravado.
 */
class Recrutamento
{
    private const ABERTO = 'recruitment_open';

    private const FECHA_EM = 'recruitment_closes_at';

    /** As candidaturas estão abertas neste momento? */
    public static function aberto(): bool
    {
        $aberto = Setting::where('key', self::ABERTO)->value('value') !== '0';
        if (! $aberto) {
            return false;
        }

        $fechaEm = Setting::where('key', self::FECHA_EM)->value('value');
        if ($fechaEm && Carbon::parse($fechaEm)->isPast()) {
            self::gravar(false, null);

            return false;
        }

        return true;
    }

    /** Estado e prazo, para o portal mostrar até quando é que dá. */
    public static function janela(): array
    {
        $aberto = self::aberto();
        $fechaEm = Setting::where('key', self::FECHA_EM)->value('value');

        return [
            'open' => $aberto,
            'closes_at' => $aberto ? $fechaEm : null,
        ];
    }

    /** Abre ou fecha, com prazo opcional. */
    public static function gravar(bool $aberto, ?string $fechaEm): void
    {
        Setting::updateOrCreate(['key' => self::ABERTO], ['value' => $aberto ? '1' : '0']);
        Setting::updateOrCreate(['key' => self::FECHA_EM], [
            'value' => $aberto && $fechaEm ? Carbon::parse($fechaEm, config('app.timezone'))->toDateTimeString() : null,
        ]);
    }
}
