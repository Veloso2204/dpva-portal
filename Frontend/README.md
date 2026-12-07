# DPVA Portal — Frontend (Angular 18)

Aplicação Angular do portal do Departamento de Polícia de Vila Aurora (fictício).
Vê o [README principal](../README.md) para a descrição completa e as contas de demonstração.

```bash
npm install
npm start          # http://localhost:4200 (precisa da API em http://localhost:8000)
npm run build      # build de produção
```

- `src/environments/environment.ts` — `apiUrl` e `requireDiscord` (desligado em local)
- `src/app/core` — modelos, serviços (API, autenticação, tempo real, OCR) e guards
- `src/app/pages` — páginas (público, cidadão, jurídico, agente, FTO, comando)
- `src/app/shared` — componentes reutilizáveis (logo, avatar, chat, mapa, documentos para impressão…)
