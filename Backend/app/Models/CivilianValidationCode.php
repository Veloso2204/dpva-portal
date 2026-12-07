<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Hash;

/**
 * Código de validação presencial de um cidadão.
 *
 * Vive poucos minutos, serve uma vez e fica no registo depois de usado — é ao
 * mesmo tempo o segredo e a prova de que o bypass aconteceu.
 */
class CivilianValidationCode extends Model
{
    /** Minutos de vida do código. Curto: é ditado ao balcão, não guardado. */
    public const MINUTOS = 5;

    /** Tentativas erradas antes de o código ser queimado. */
    public const MAX_TENTATIVAS = 5;

    protected $fillable = [
        'civilian_id', 'code_hash', 'expires_at', 'attempts',
        'consumed_at', 'officer_id', 'officer_name', 'supervision_on_duty',
    ];

    protected $casts = [
        'expires_at' => 'datetime',
        'consumed_at' => 'datetime',
        'supervision_on_duty' => 'boolean',
    ];

    protected $hidden = ['code_hash'];

    /** Códigos que ainda podem ser usados. */
    public function scopeUtilizavel(Builder $q): Builder
    {
        return $q->whereNull('consumed_at')
            ->where('expires_at', '>', now())
            ->where('attempts', '<', self::MAX_TENTATIVAS);
    }

    /** Gera um código novo e invalida o anterior — só um vale de cada vez. */
    public static function emitirPara(Civilian $civil): array
    {
        self::where('civilian_id', $civil->id)->whereNull('consumed_at')->delete();

        $codigo = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        $registo = self::create([
            'civilian_id' => $civil->id,
            'code_hash' => Hash::make($codigo),
            'expires_at' => now()->addMinutes(self::MINUTOS),
        ]);

        return ['codigo' => $codigo, 'registo' => $registo];
    }

    public function confere(string $codigo): bool
    {
        return Hash::check($codigo, $this->code_hash);
    }
}
