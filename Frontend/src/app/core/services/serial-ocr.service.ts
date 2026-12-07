import { Injectable } from '@angular/core';

/** Imagem em tons de cinza (0–255), linha a linha. */
interface Cinza { w: number; h: number; g: Uint8ClampedArray; }

/** Um carácter recortado da linha do nº de série (colunas a..b, linhas t..u). */
interface Glifo { a: number; b: number; t: number; u: number; }

export interface SerialDetetado {
  serial: string;
  /** Posições dos caracteres em que o OCR teve menos certeza. */
  duvidosos: number[];
  /** Recorte da linha lida, para o agente comparar com o que foi detetado. */
  recorte: string;
}

const ALFANUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/**
 * Lê o nº de série de um print do inventário do jogo.
 *
 * Um OCR "normal" sobre a imagem inteira lê mal esta fonte: os caracteres estão
 * muito juntos e confunde 5/S, 9/O e sobretudo I/1. Por isso:
 *   1. Lê a imagem inteira só para encontrar a linha a seguir a "Nr de série".
 *   2. Recorta essa linha e separa-a em caracteres pelas colunas vazias.
 *   3. I e 1 decidem-se pela forma (o 1 tem a "bandeira" no topo).
 *   4. Os restantes lêem-se um a um, com algumas variações, e fica o mais certo.
 *
 * Corre tudo no browser (tesseract.js); a imagem não sai do computador.
 */
@Injectable({ providedIn: 'root' })
export class SerialOcrService {

  async detetar(ficheiro: Blob): Promise<SerialDetetado | null> {
    // O tesseract.js é CommonJS: no build de produção o import dinâmico só traz
    // o `default`; no de desenvolvimento traz os nomes diretamente.
    const mod = await import('tesseract.js');
    const { createWorker, PSM } = ('createWorker' in mod ? mod : (mod as any).default) as typeof mod;
    const img = await createImageBitmap(ficheiro);
    const base = this.cinza(this.desenhar(img, 1));
    const worker = await createWorker('eng');

    try {
      // 1. Encontrar a linha do nº de série (texto claro → invertido para o OCR).
      const esc = Math.min(3, Math.max(1, 2400 / Math.max(img.width, img.height)));
      const grande = this.cinza(this.desenhar(img, esc));
      const pagina = await worker.recognize(this.paraCanvas(grande, true), {}, { blocks: true });
      const linhas = (pagina.data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines));
      const i = linhas.findIndex((l) => /s[ée]rie|serial/i.test(l.text));
      const linha = (i >= 0 ? linhas[i + 1] : undefined)
        ?? linhas.find((l) => /\b(?=\w*\d)(?=\w*[A-Z])[A-Z0-9]{8,}\b/i.test(l.text));
      if (!linha) return null;

      // 2. Recortar a linha na imagem original, com folga em cima e em baixo.
      const bb = linha.bbox;
      const folga = Math.round(((bb.y1 - bb.y0) / esc) * 0.4);
      const x0 = Math.max(0, Math.floor(bb.x0 / esc) - 4);
      const y0 = Math.max(0, Math.floor(bb.y0 / esc) - folga);
      const x1 = Math.min(base.w, Math.ceil(bb.x1 / esc) + 4);
      const y1 = Math.min(base.h, Math.ceil(bb.y1 / esc) + folga);
      const corte = this.recortar(base, x0, y0, x1 - x0, y1 - y0);
      const seg = this.segmentar(corte);
      if (!seg || !seg.glifos.length) return null;

      // 3 e 4. Carácter a carácter.
      await worker.setParameters({
        tessedit_pageseg_mode: PSM.SINGLE_WORD,
        tessedit_char_whitelist: ALFANUM,
      });
      let serial = '';
      const duvidosos: number[] = [];
      for (const q of seg.glifos) {
        const fino = this.finoIou1(seg, q);
        if (fino) { serial += fino; continue; }

        let melhor = { t: '', c: -1 };
        for (const binario of [false, true]) {
          for (const altura of [40, 64]) {
            const r = await worker.recognize(this.glifoCanvas(seg, q, binario, altura / seg.H));
            const t = r.data.text.replace(/\s/g, '');
            if (t && r.data.confidence > melhor.c) melhor = { t, c: r.data.confidence };
          }
        }
        if (!melhor.t || melhor.c < 70) {
          for (let k = 0; k < Math.max(1, melhor.t.length); k++) duvidosos.push(serial.length + k);
        }
        serial += melhor.t || '?';
      }

      return { serial, duvidosos, recorte: this.paraCanvas(corte, false).toDataURL() };
    } finally {
      img.close();
      await worker.terminate();
    }
  }

  // ---- Separação em caracteres ---------------------------------------------

  private segmentar(linha: Cinza) {
    // Texto claro sobre fundo escuro; se o print for ao contrário, inverte.
    const G = this.percentil(linha.g, 0.5) > 128
      ? { ...linha, g: linha.g.map((v) => 255 - v) } : linha;
    const fundo = this.percentil(G.g, 0.5);
    const letra = this.percentil(G.g, 0.97);
    const limiar = fundo + 0.7 * (letra - fundo);
    const on = (x: number, y: number) => G.g[y * G.w + x] > limiar;

    let top = -1, bot = -1;
    for (let y = 0; y < G.h; y++) {
      for (let x = 0; x < G.w; x++) if (on(x, y)) { if (top < 0) top = y; bot = y; break; }
    }
    if (top < 0) return null;
    const H = bot - top + 1;

    // Colunas sem tinta separam os caracteres.
    const corridas: [number, number][] = [];
    let s = -1;
    for (let x = 0; x <= G.w; x++) {
      let tinta = false;
      if (x < G.w) for (let y = top; y <= bot; y++) if (on(x, y)) { tinta = true; break; }
      if (tinta && s < 0) s = x;
      if (!tinta && s >= 0) { corridas.push([s, x]); s = -1; }
    }

    const glifos: Glifo[] = corridas.map(([a, b]) => {
      let t = bot, u = top;
      for (let x = a; x < b; x++) for (let y = top; y <= bot; y++) if (on(x, y)) { t = Math.min(t, y); u = Math.max(u, y); }
      return { a, b, t, u };
    }).filter((q) => q.u - q.t + 1 >= H * 0.6); // pontos soltos são ruído

    return { G, limiar, top, bot, H, glifos, on };
  }

  /** Para caracteres estreitos: "1" se tiver a bandeira no topo, à esquerda da haste; senão "I". */
  private finoIou1(seg: NonNullable<ReturnType<SerialOcrService['segmentar']>>, q: Glifo): string | null {
    const { on, H } = seg;
    if (q.b - q.a > H * 0.45) return null;

    const colunas: number[] = [];
    for (let x = q.a; x < q.b; x++) {
      let n = 0;
      for (let y = q.t; y <= q.u; y++) if (on(x, y)) n++;
      colunas.push(n);
    }
    const max = Math.max(...colunas);
    const haste = q.a + colunas.findIndex((n) => n >= max * 0.8);
    const alcance = (y: number) => { for (let x = q.a; x < haste; x++) if (on(x, y)) return haste - x; return 0; };

    const hh = q.u - q.t + 1;
    const corte = q.t + Math.ceil(hh * 0.35);
    let bandeira = 0;
    for (let y = q.t; y < corte; y++) bandeira = Math.max(bandeira, alcance(y));
    const corpo: number[] = [];
    for (let y = corte; y <= q.u; y++) corpo.push(alcance(y));
    corpo.sort((a, b) => a - b);
    const normal = corpo[Math.floor(corpo.length / 2)] ?? 0;

    return bandeira - normal >= Math.max(1, Math.round(hh * 0.12)) ? '1' : 'I';
  }

  // ---- Canvas --------------------------------------------------------------

  private desenhar(img: ImageBitmap, escala: number): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * escala);
    c.height = Math.round(img.height * escala);
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  private cinza(c: HTMLCanvasElement): Cinza {
    const { data } = c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height);
    const g = new Uint8ClampedArray(c.width * c.height);
    for (let i = 0; i < g.length; i++) g[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
    return { w: c.width, h: c.height, g };
  }

  private paraCanvas({ w, h, g }: Cinza, inverter: boolean): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    const im = ctx.createImageData(w, h);
    for (let i = 0; i < g.length; i++) {
      const v = inverter ? 255 - g[i] : g[i];
      im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v;
      im.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
    return c;
  }

  private recortar(G: Cinza, x0: number, y0: number, w: number, h: number): Cinza {
    const g = new Uint8ClampedArray(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g[y * w + x] = G.g[(y0 + y) * G.w + x0 + x];
    return { w, h, g };
  }

  /** Um carácter sozinho, escuro sobre branco e ampliado, como o tesseract gosta. */
  private glifoCanvas(seg: NonNullable<ReturnType<SerialOcrService['segmentar']>>, q: Glifo,
                      binario: boolean, escala: number): HTMLCanvasElement {
    const pad = 4;
    const w = q.b - q.a + 2 * pad, h = seg.H + 2 * pad;
    const g = new Uint8ClampedArray(w * h).fill(255);
    for (let x = q.a; x < q.b; x++) {
      for (let y = seg.top; y <= seg.bot; y++) {
        const v = seg.G.g[y * seg.G.w + x];
        g[(y - seg.top + pad) * w + x - q.a + pad] = binario ? (v > seg.limiar ? 0 : 255) : 255 - v;
      }
    }
    const pequeno = this.paraCanvas({ w, h, g }, false);
    const c = document.createElement('canvas');
    c.width = Math.round(w * escala);
    c.height = Math.round(h * escala);
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(pequeno, 0, 0, c.width, c.height);
    return c;
  }

  private percentil(arr: Uint8ClampedArray, p: number): number {
    const s = Array.from(arr).sort((a, b) => a - b);
    return s[Math.floor((s.length - 1) * p)];
  }
}
