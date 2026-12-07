import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { TokenService } from './token.service';
import { ToastService } from './ui.service';

// Evita repetir o mesmo aviso quando vários pedidos falham em simultâneo
// (o arranque dispara várias chamadas ao mesmo tempo).
const lastToast: Record<string, number> = {};
function once(key: string, ms = 4000): boolean {
  const now = Date.now();
  if (now - (lastToast[key] ?? 0) < ms) return false;
  lastToast[key] = now;
  return true;
}

/** Anexa o token Bearer a todos os pedidos e traduz as recusas da API. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const tokens = inject(TokenService);
  const toast = inject(ToastService);
  const token = tokens.token;

  if (token) {
    req = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  }

  return next(req).pipe(
    catchError((err) => {
      // Sessão expirada ou token inválido.
      if (err?.status === 401 && token) {
        tokens.clear();
        if (once('401')) toast.error('A tua sessão expirou. Inicia sessão novamente.');
      }

      // Sem permissão. O backend valida as patentes e o tipo de conta, por isso
      // uma ação vedada chega aqui — sem este aviso falhava em silêncio.
      if (err?.status === 403) {
        const msg = err?.error?.message;
        // A mudança de password obrigatória tem tratamento próprio nos guards.
        if (!String(msg ?? '').includes('nova password') && once('403')) {
          toast.error(msg || 'Não tens permissão para executar esta ação.');
        }
      }

      // Demasiados pedidos (limites de /login e dos formulários públicos).
      if (err?.status === 429) {
        const wait = Number(err?.headers?.get?.('Retry-After') ?? 0);
        if (once('429')) {
          toast.error(wait
            ? `Demasiadas tentativas. Tenta novamente daqui a ${wait} segundos.`
            : 'Demasiadas tentativas. Aguarda um momento e tenta novamente.');
        }
      }

      return throwError(() => err);
    })
  );
};
