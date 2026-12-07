# DPVA — Backend (API Laravel 11)

API REST do Departamento de Polícia de Vila Aurora. Guarda toda a informação do
site: agentes, frota, código penal, nível de alerta, candidaturas de recrutamento e
relatórios de formação FTO.

## Requisitos
- PHP 8.2+ (extensão `pdo_pgsql` ativa no php.ini)
- Composer
- PostgreSQL 13+ (com pgAdmin, opcional)

> Também funciona com MySQL/MariaDB — basta pôr `DB_CONNECTION=mysql`.

## Instalação

```bash
cd Backend
composer install
```

Copia o `.env.example` para `.env`, gera a chave (`php artisan key:generate`) e ajusta a ligação PostgreSQL:

```
DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=dpva_portal
DB_USERNAME=postgres
DB_PASSWORD=postgres
```

## Base de dados

```bash
php artisan migrate --seed
```
Cria as tabelas e insere os dados de demonstração (todos fictícios): 36 agentes com
certificados, 6 viaturas, 45 artigos do código penal, regulamento interno, códigos de
rádio, unidades, nível de alerta, notícias e relatórios FTO e de patrulha de exemplo.

## Ligação simbólica do storage (fotos)

As fotos dos agentes são guardadas em `storage/app/public` e servidas em `/storage`.
Corre uma vez:

```bash
php artisan storage:link
```

## Arrancar

```bash
php artisan serve      # http://localhost:8000
```

> Notas de sessão/segurança: o token de login é guardado no browser (localStorage) e a
> sessão sobrevive ao F5. Agentes novos são obrigados a mudar a password no 1.º login;
> quem perde a password pede reposição no ecrã de login (aprovada pelo Comando).

Testa: `GET http://localhost:8000/api` deve listar os recursos disponíveis.

## Estrutura

```
Backend/
├── app/
│   ├── Models/            → Officer, Vehicle, PenalArticle, AlertState,
│   │                        RecruitmentApplication, TrainingReport
│   └── Http/Controllers/  → CRUD por recurso + AuthController
├── config/                → app, database, cors, cache, session, ...
├── database/
│   ├── migrations/        → esquema das tabelas
│   ├── seeders/           → DatabaseSeeder, RosterSeeder, MopSeeder, CommCodeSeeder, DemoContentSeeder
│   └── data/penal_code.php → código penal fictício (seed)
├── routes/api.php         → definição dos endpoints
└── .env                   → configuração (BD, CORS, APP_KEY)
```

## Endpoints

Base: `http://localhost:8000/api`

- `GET|POST /officers`, `GET|PUT|DELETE /officers/{id}`, `GET /officers-provisional`
- `GET|POST /vehicles`, `GET|PUT|DELETE /vehicles/{id}`
- `GET|POST /penal-articles`, `GET|PUT|DELETE /penal-articles/{id}`
- `GET /alert`, `PUT /alert`
- `GET|POST /recruitment`, `GET|PUT|DELETE /recruitment/{id}`
- `GET|POST /training-reports`, `GET|PUT|DELETE /training-reports/{id}`
- `GET /trainees/{officer}/reports`
- `GET|POST /civilians`, `PUT /civilians/{id}` — validação de civis (aceitar/rejeitar)
- `GET|POST /complaints`, `PUT /complaints/{id}` — queixas (a API recusa se o NSS não for "Válido")
- `GET|POST /impounded-vehicles`, `DELETE /impounded-vehicles/{id}`
- `POST /login` — `{ username, password }`

### CORS
`config/cors.php` permite a origem em `FRONTEND_URL` (por defeito `http://localhost:4200`).

---
*Dados fictícios para demonstração. As passwords dos seeders são apenas de exemplo.*
