import { Injectable } from '@angular/core';

/** Guarda o token de autenticação (Sanctum) em localStorage. */
@Injectable({ providedIn: 'root' })
export class TokenService {
  private readonly key = 'dpva_token';

  get token(): string | null {
    try {
      const t = localStorage.getItem(this.key);
      // Nunca tratar 'undefined'/'null' (guardados por engano) como token válido.
      return t && t !== 'undefined' && t !== 'null' ? t : null;
    } catch { return null; }
  }
  set(token: string | null | undefined): void {
    try {
      if (!token || token === 'undefined' || token === 'null') { this.clear(); return; }
      localStorage.setItem(this.key, token);
    } catch { /* ignore */ }
  }
  clear(): void {
    try { localStorage.removeItem(this.key); } catch { /* ignore */ }
  }
}
