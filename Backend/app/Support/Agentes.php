<?php

namespace App\Support;

use App\Models\Officer;
use App\Models\RecruitmentApplication;
use Illuminate\Support\Str;

/**
 * Entrada de um candidato no efetivo.
 *
 * Aprovada a candidatura, o candidato passa a agente provisório sem ninguém
 * ter de voltar a escrever o que ele já escreveu: o nome vem da candidatura, o
 * indicativo é o primeiro livre da gama dos provisórios e a conta entra com a
 * password inicial do departamento, obrigado a trocá-la no primeiro acesso.
 */
class Agentes
{
    /** Divisão de entrada: um provisório começa sempre na rua. */
    private const DIVISAO = 'Patrulha';

    /**
     * Cria o agente provisório da candidatura, se ainda não existir.
     *
     * Devolve null quando já há agente com aquele nome — reaproveitar é pior
     * do que não fazer nada, porque o registo existente pode não ser dele.
     */
    public static function daCandidatura(RecruitmentApplication $candidatura): ?Officer
    {
        $nome = trim((string) $candidatura->full_name);
        if ($nome === '' || Officer::where('name', $nome)->exists()) {
            return null;
        }

        return Officer::create([
            'name' => $nome,
            'rank' => Ranks::PROVISIONAL,
            'badge' => Badges::nextFree(Ranks::PROVISIONAL) ?? self::indicativoLivre(),
            'division' => self::DIVISAO,
            'units' => [],
            'status' => 'FORA DE SERVIÇO',
            'joined' => now()->toDateString(),
            'role' => 'agent',
            'username' => self::username($nome),
            'uid' => 'VA-'.strtoupper(substr(md5($nome.microtime()), 0, 8)),
            'is_provisional' => true,
            'password' => 'dpva123',
            'must_change_password' => true,
        ]);
    }

    /**
     * Nome de utilizador no formato da casa: nome.apelido.
     *
     * Havendo choque, junta-se um número — dois agentes com o mesmo nome é
     * raro, mas não é impossível.
     */
    private static function username(string $nome): string
    {
        $partes = preg_split('/\s+/', Str::ascii(mb_strtolower($nome))) ?: [];
        $partes = array_values(array_filter(array_map(
            fn ($p) => preg_replace('/[^a-z]/', '', $p),
            $partes
        )));

        $base = count($partes) > 1
            ? $partes[0].'.'.$partes[count($partes) - 1]
            : ($partes[0] ?? 'agente');

        $username = $base;
        for ($n = 2; Officer::where('username', $username)->exists(); $n++) {
            $username = $base.$n;
        }

        return $username;
    }

    /** Rede de segurança: a gama dos provisórios cheia não impede a entrada. */
    private static function indicativoLivre(): string
    {
        $ocupados = Officer::pluck('badge')->map(fn ($b) => (int) $b)->all();

        for ($n = 900; $n < 999; $n++) {
            if (! in_array($n, $ocupados, true)) {
                return (string) $n;
            }
        }

        return (string) random_int(1000, 9999);
    }
}
