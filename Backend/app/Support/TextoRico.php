<?php

namespace App\Support;

/**
 * Texto escrito com formatação no portal.
 *
 * A descrição da queixa é escrita num editor com negrito, itálico e listas, ou
 * seja chega aqui como HTML vindo do browser — que é tudo menos de confiança.
 * Guarda-se só o que é formatação: as etiquetas da lista branca, sem um único
 * atributo, o que deixa de fora estilos, scripts e tratadores de eventos.
 */
class TextoRico
{
    private const PERMITIDAS = ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'ul', 'ol', 'li', 'blockquote'];

    /** Deixa o HTML reduzido a formatação simples. */
    public static function limpar(?string $html): ?string
    {
        if ($html === null) {
            return null;
        }

        // Primeiro os blocos cujo conteúdo também não interessa: sem isto o
        // corpo de um <script> sobrevive como texto solto no meio da queixa.
        $limpo = preg_replace('#<\s*(script|style|iframe|object|embed)\b[^>]*>.*?<\s*/\s*\1\s*>#is', '', $html);
        $limpo = preg_replace('#<\s*(script|style|iframe|object|embed)\b[^>]*>.*#is', '', (string) $limpo);

        $permitidas = '<'.implode('><', self::PERMITIDAS).'>';
        $limpo = strip_tags((string) $limpo, $permitidas);

        // Fora as etiquetas, fora os atributos: é onde se esconde o resto.
        $limpo = preg_replace('/<\s*([a-z]+)(\s[^>]*)?>/i', '<$1>', $limpo);
        $limpo = preg_replace('/<\s*\/\s*([a-z]+)\s*>/i', '</$1>', $limpo);

        return trim((string) $limpo);
    }

    /** O mesmo texto sem formatação, para listagens, avisos e Discord. */
    public static function emLinha(?string $html, int $max = 0): string
    {
        $texto = trim(html_entity_decode(strip_tags(
            preg_replace('/<(br|\/p|\/li|\/blockquote)\s*\/?>/i', ' ', (string) $html)
        ), ENT_QUOTES | ENT_HTML5, 'UTF-8'));

        $texto = (string) preg_replace('/\s+/u', ' ', $texto);

        return $max > 0 && mb_strlen($texto) > $max
            ? mb_substr($texto, 0, $max - 1).'…'
            : $texto;
    }

    /** Sobra alguma coisa depois de tirar a formatação? */
    public static function vazio(?string $html): bool
    {
        return self::emLinha($html) === '';
    }
}
