<?php

namespace App\Models\Concerns;

use App\Models\Officer;
use Illuminate\Support\Facades\Hash;

/**
 * Código de seis dígitos dado ao balcão.
 *
 * Garante que houve atendimento presencial antes de um formulário do portal
 * abrir: o cidadão pede, desloca-se ao departamento, um agente confirma-o e
 * dita-lhe o código. Vive pouco tempo, guarda-se cifrado e queima-se ao fim de
 * algumas tentativas erradas — é um segredo de curta duração, não uma password.
 *
 * Quem usa o trait define MINUTOS_CODIGO, MAX_TENTATIVAS e CODIGO_EMITIDO.
 */
trait CodigoDeBalcao
{
    /** Emite um código novo para o balcão e devolve-o em claro. */
    public function emitirCodigo(Officer $officer): string
    {
        $codigo = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        $this->update([
            'code_hash' => Hash::make($codigo),
            'code_expires_at' => now()->addMinutes(static::MINUTOS_CODIGO),
            'code_issued_by' => $officer->rank.' '.$officer->name,
            'code_issued_at' => now(),
            'code_used_at' => null,
            'code_attempts' => 0,
            'status' => static::CODIGO_EMITIDO,
        ]);

        return $codigo;
    }

    public function codigoUtilizavel(): bool
    {
        return $this->code_hash
            && ! $this->code_used_at
            && $this->code_expires_at
            && $this->code_expires_at->isFuture()
            && $this->code_attempts < static::MAX_TENTATIVAS;
    }

    public function confereCodigo(string $codigo): bool
    {
        return Hash::check($codigo, (string) $this->code_hash);
    }

    /** O formulário já foi desbloqueado com o código do balcão. */
    public function desbloqueado(): bool
    {
        return $this->code_used_at !== null;
    }
}
