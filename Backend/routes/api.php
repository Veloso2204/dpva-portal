<?php

use App\Http\Controllers\AbsenceRequestController;
use App\Http\Controllers\AgentAssetController;
use App\Http\Controllers\AlertController;
use App\Http\Controllers\AppointmentController;
use App\Http\Controllers\AuditLogController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BodycamController;
use App\Http\Controllers\BootstrapController;
use App\Http\Controllers\CertificateController;
use App\Http\Controllers\CivilianController;
use App\Http\Controllers\CivilianMeetingController;
use App\Http\Controllers\CivilianValidationController;
use App\Http\Controllers\CivilianVehicleController;
use App\Http\Controllers\CoercionMeasureController;
use App\Http\Controllers\CommCodeController;
use App\Http\Controllers\ComplaintController;
use App\Http\Controllers\DiscordAuthController;
use App\Http\Controllers\EventRequestController;
use App\Http\Controllers\ExamRequestController;
use App\Http\Controllers\FleetCategoryController;
use App\Http\Controllers\ForenseHandoffController;
use App\Http\Controllers\ImpoundedVehicleController;
use App\Http\Controllers\LegalProfessionalController;
use App\Http\Controllers\LegalRequestController;
use App\Http\Controllers\MopDocController;
use App\Http\Controllers\MopSectionController;
use App\Http\Controllers\NewsController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\OfficerController;
use App\Http\Controllers\PasswordResetRequestController;
use App\Http\Controllers\PatrolReportController;
use App\Http\Controllers\PenalArticleController;
use App\Http\Controllers\PromotionProposalController;
use App\Http\Controllers\RealtimeController;
use App\Http\Controllers\RecruitmentApplicationController;
use App\Http\Controllers\SettingController;
use App\Http\Controllers\TrainingEventController;
use App\Http\Controllers\TrainingReportController;
use App\Http\Controllers\UniformEntryController;
use App\Http\Controllers\UnitController;
use App\Http\Controllers\UploadController;
use App\Http\Controllers\VehicleController;
use App\Http\Controllers\WarrantController;
use Illuminate\Support\Facades\Route;

// Estado geral da API
Route::get('/', fn () => response()->json([
    'service' => 'DPVA API',
    'version' => '2.1',
    'auth' => 'Sanctum (Bearer token)',
]));

// =====================================================================
//  ROTAS PÚBLICAS
//  Apenas conteúdo do site público + autenticação + registos iniciais.
// =====================================================================
// Autenticação — limitada por IP e por conta tentada (travão a força bruta).
Route::middleware(['auditar:entrada', 'throttle:login'])->group(function () {
    Route::post('login', [AuthController::class, 'login']);
    Route::post('civilian-login', [CivilianController::class, 'login']);
    Route::post('legal-login', [LegalProfessionalController::class, 'login']);
});
// Pedido de reposição de password (agente sem sessão) — público
Route::post('password-reset-requests', [PasswordResetRequestController::class, 'store'])
    ->middleware('throttle:public-write');

// Conteúdo público do site
Route::apiResource('officers', OfficerController::class)->only(['index', 'show']);
Route::apiResource('vehicles', VehicleController::class)->only(['index', 'show']);
Route::apiResource('penal-articles', PenalArticleController::class)->only(['index', 'show']);
Route::get('alert', [AlertController::class, 'show']);
Route::apiResource('news', NewsController::class)->only(['index', 'show']); // notícias públicas
Route::get('units', [UnitController::class, 'index']); // unidades (públicas — usadas no efetivo)
Route::get('realtime', [RealtimeController::class, 'show']); // ligação ao tempo real (Reverb)
Route::get('settings', [SettingController::class, 'index']); // definições públicas (ex.: recrutamento aberto)
// Etiquetas da frota: a lista é pública (a frota também é); geri-las é da supervisão.
Route::get('fleet-categories', [FleetCategoryController::class, 'index']);
// Manuais no Google Docs: a lista é pública para o portal os mostrar.
Route::get('mop-docs', [MopDocController::class, 'index']);

// Registos iniciais (feitos por quem ainda não tem conta)
Route::middleware('throttle:public-write')->group(function () {
    Route::apiResource('civilians', CivilianController::class)->only(['store']);             // pedido de validação
    Route::apiResource('legal-professionals', LegalProfessionalController::class)->only(['store']); // registo jurídico
    Route::apiResource('recruitment', RecruitmentApplicationController::class)->only(['store']);     // candidatura (pública)
});

// Callback do OAuth do Discord — público (protegido pelo state assinado).
Route::get('discord/callback', [DiscordAuthController::class, 'callback']);

// =====================================================================
//  ROTAS PROTEGIDAS (exigem sessão iniciada — token Sanctum)
//  Agentes, administradores, cidadãos e advogados autenticados.
// =====================================================================
Route::middleware(['auth:sanctum', 'password.changed', 'discord.linked'])->group(function () {
    // -----------------------------------------------------------------
    //  Comum a qualquer tipo de sessão (agente, cidadão ou jurídico)
    // -----------------------------------------------------------------
    Route::get('me', [AuthController::class, 'me']);
    Route::get('bootstrap', [BootstrapController::class, 'index']); // devolve só o que o tipo de conta pode ver
    Route::post('logout', [AuthController::class, 'logout']);

    // -----------------------------------------------------------------
    //  Cidadãos validados
    // -----------------------------------------------------------------
    // Mudar a password vale mesmo com a conta por validar: quem se candidata
    // entra no portal para acompanhar a candidatura e tem de a poder definir.
    Route::post('civilian/change-password', [CivilianController::class, 'changePassword'])
        ->middleware('account:civilian-any');
    // O cidadão trata da sua ficha e dos seus veículos.
    Route::put('civilian/me', [CivilianController::class, 'updateMe'])
        ->middleware('account:civilian');
    Route::get('civilian/vehicles', [CivilianVehicleController::class, 'mine'])
        ->middleware('account:civilian');
    Route::post('civilian/vehicles', [CivilianVehicleController::class, 'storeMine'])
        ->middleware('account:civilian');
    // Validação presencial por código: o cidadão gera, o agente confirma.
    // A geração é limitada — o código é para ser ditado, não experimentado.
    Route::post('civilian/validation-code', [CivilianValidationController::class, 'emitir'])
        ->middleware(['account:civilian-any', 'throttle:validacao-codigo']);
    Route::get('civilian/validation-code', [CivilianValidationController::class, 'estado'])
        ->middleware('account:civilian-any');

    // Conversa da candidatura, do lado do candidato: vale com a conta por
    // validar, que é o estado em que ele está enquanto se candidata.
    Route::post('civilian/recruitment/{recruitment}/messages', [RecruitmentApplicationController::class, 'message'])
        ->middleware('account:civilian-any');

    // Reuniões com a supervisão, pedidas pelo cidadão.
    Route::post('civilian/meetings', [CivilianMeetingController::class, 'store'])
        ->middleware('account:civilian');

    // Apoio policial a eventos: o código sai do balcão, o formulário abre com ele.
    Route::post('civilian/event-requests', [EventRequestController::class, 'store'])
        ->middleware('account:civilian');
    Route::post('civilian/event-requests/{event_request}/unlock', [EventRequestController::class, 'unlock'])
        ->middleware(['account:civilian', 'throttle:validacao-codigo']);
    Route::put('civilian/event-requests/{event_request}', [EventRequestController::class, 'update'])
        ->middleware('account:civilian');

    // Queixas: o código sai do balcão, o formulário da queixa abre com ele.
    Route::post('civilian/complaints', [ComplaintController::class, 'requestCode'])
        ->middleware('account:civilian');
    Route::post('civilian/complaints/{complaint}/unlock', [ComplaintController::class, 'unlock'])
        ->middleware(['account:civilian', 'throttle:validacao-codigo']);
    Route::put('civilian/complaints/{complaint}', [ComplaintController::class, 'submit'])
        ->middleware('account:civilian');

    // Reunião: conversa, proposta de outra hora e resposta à proposta.
    Route::post('civilian-meetings/{civilian_meeting}/messages', [CivilianMeetingController::class, 'message'])
        ->middleware('account:officer,civilian');
    Route::post('civilian-meetings/{civilian_meeting}/propose', [CivilianMeetingController::class, 'propose'])
        ->middleware('account:officer,civilian');
    Route::post('civilian-meetings/{civilian_meeting}/answer-proposal', [CivilianMeetingController::class, 'answerProposal'])
        ->middleware('account:officer,civilian');

    // Apagar o que ainda não foi decidido: pelo dono ou pela supervisão.
    Route::delete('civilian-meetings/{civilian_meeting}', [CivilianMeetingController::class, 'destroy'])
        ->middleware('account:officer,civilian');
    Route::delete('event-requests/{event_request}', [EventRequestController::class, 'destroy'])
        ->middleware('account:officer,civilian');

    // Conversa do pedido de evento: fala o requerente e a supervisão.
    Route::post('event-requests/{event_request}/messages', [EventRequestController::class, 'message'])
        ->middleware('account:officer,civilian');

    // Conversa da queixa: fala o cidadão dela e os agentes.
    Route::post('complaints/{complaint}/messages', [ComplaintController::class, 'message'])
        ->middleware('account:officer,civilian');

    // Marcação de levantamento: feita pelo cidadão, também registável por um agente.
    Route::post('appointments', [AppointmentController::class, 'store'])
        ->middleware('account:officer,civilian');
    // Conversa da marcação: fala o cidadão dela e o agente que a aceitou.
    Route::post('appointments/{appointment}/messages', [AppointmentController::class, 'message'])
        ->middleware('account:officer,civilian');
    // O cidadão responde à hora que o agente propôs.
    Route::post('appointments/{appointment}/answer', [AppointmentController::class, 'answer'])
        ->middleware('account:civilian');

    // -----------------------------------------------------------------
    //  Advogados / procuradores validados
    // -----------------------------------------------------------------
    Route::get('legal/me/discord/link', [DiscordAuthController::class, 'legalLinkUrl'])
        ->middleware('account:legal');
    Route::post('legal/change-password', [LegalProfessionalController::class, 'changePassword'])
        ->middleware('account:legal');

    // Pedidos de apoio jurídico e reuniões: partilhados entre agentes e o foro.
    Route::put('legal-requests/{legal_request}', [LegalRequestController::class, 'update'])
        ->middleware('account:officer,legal');
    // Conversa do pedido: falam o agente, a supervisão e o foro.
    Route::post('legal-requests/{legal_request}/messages', [LegalRequestController::class, 'message'])
        ->middleware('account:officer,legal');
    Route::delete('legal-requests/{legal_request}', [LegalRequestController::class, 'destroy'])
        ->middleware('account:officer');
    // Medidas de coação: os agentes aplicam-nas, o Departamento de Justiça consulta.
    Route::get('coercion-measures', [CoercionMeasureController::class, 'index'])
        ->middleware('account:officer,legal');
    Route::post('training-events', [TrainingEventController::class, 'store'])
        ->middleware('account:officer,legal');
    Route::put('training-events/{training_event}', [TrainingEventController::class, 'update'])
        ->middleware('account:officer,legal');

    // =================================================================
    //  AGENTES — tudo o que se segue exige uma conta de agente.
    // =================================================================
    Route::middleware('account:officer')->group(function () {
        Route::post('me/discord-id', [AuthController::class, 'setDiscordId']);
        Route::get('me/discord/link', [DiscordAuthController::class, 'linkUrl']);

        // SSO — entrada automática no Portal Forense
        Route::post('forense/handoff', [ForenseHandoffController::class, 'redirect']);
        Route::post('change-password', [AuthController::class, 'changePassword']);
        Route::post('uploads/officer-photo', [UploadController::class, 'officerPhoto']);

        // ---- Trabalho corrente de qualquer agente ----
        Route::get('officers-provisional', [OfficerController::class, 'provisional']);
        // Indicativo proposto para uma patente (ecrã de promoção).
        Route::get('officers-next-badge', [OfficerController::class, 'nextBadge']);
        Route::apiResource('training-reports', TrainingReportController::class)->only(['index', 'show', 'store', 'update', 'destroy']);
        Route::get('trainees/{officer}/reports', [TrainingReportController::class, 'forTrainee']);
        Route::apiResource('complaints', ComplaintController::class)->only(['index', 'show', 'update', 'destroy']);
        // Queixa: o agente confirma o atendimento ao balcão e dita o código.
        Route::post('complaints/{complaint}/code', [ComplaintController::class, 'issueCode']);
        Route::apiResource('impounded-vehicles', ImpoundedVehicleController::class)->only(['index', 'show', 'store', 'update', 'destroy']);
        Route::apiResource('appointments', AppointmentController::class)->only(['index', 'show', 'update', 'destroy']);
        // O agente sugere outra hora ao cidadão.
        Route::post('appointments/{appointment}/counter', [AppointmentController::class, 'counter']);
        Route::apiResource('legal-requests', LegalRequestController::class)->only(['index', 'show', 'store']);
        Route::apiResource('agent-assets', AgentAssetController::class)->only(['index', 'store', 'update', 'destroy']);
        Route::apiResource('absence-requests', AbsenceRequestController::class)->only(['index', 'store', 'destroy']);
        Route::apiResource('exam-requests', ExamRequestController::class)->only(['index', 'store']);
        // O provisório responde à data proposta pela supervisão.
        Route::post('exam-requests/{examRequest}/answer', [ExamRequestController::class, 'answer']);
        Route::get('mop-sections', [MopSectionController::class, 'index']);
        Route::get('uniform-entries', [UniformEntryController::class, 'index']);
        Route::get('comm-codes', [CommCodeController::class, 'index']);
        Route::get('certificates', [CertificateController::class, 'index']);
        Route::get('training-events', [TrainingEventController::class, 'index']);
        Route::put('fleet-categories', [FleetCategoryController::class, 'update']);
        Route::put('mop-docs', [MopDocController::class, 'update']);
        Route::get('civilians', [CivilianController::class, 'index']);
        Route::get('civilians/{civilian}', [CivilianController::class, 'show']);
        Route::get('legal-professionals', [LegalProfessionalController::class, 'index']);
        Route::get('legal-professionals/{legal_professional}', [LegalProfessionalController::class, 'show']);
        Route::post('audit-logs', [AuditLogController::class, 'store']);

        // Registo de civis: de Agente I para cima — o controlador é que decide
        // se fica logo válido ou a aguardar validação da supervisão.
        Route::post('officer-civilians', [CivilianController::class, 'storeByOfficer']);

        // Bypass de validação: o agente insere o código que o cidadão lhe ditou.
        Route::post('civilians/{civilian}/validate-code', [CivilianValidationController::class, 'validar'])
            ->middleware('throttle:validacao-codigo');

        // Reuniões pedidas por cidadãos: precisam de duas presenças da supervisão.
        Route::get('civilian-meetings', [CivilianMeetingController::class, 'index']);
        Route::post('civilian-meetings/{civilian_meeting}/attend', [CivilianMeetingController::class, 'attend']);
        Route::post('civilian-meetings/{civilian_meeting}/answer', [CivilianMeetingController::class, 'answer']);
        Route::post('civilian-meetings/{civilian_meeting}/place', [CivilianMeetingController::class, 'place']);

        // Apoio a eventos: o agente confirma o atendimento e dita o código.
        Route::get('event-requests', [EventRequestController::class, 'index']);
        Route::post('event-requests/{event_request}/code', [EventRequestController::class, 'issueCode']);
        Route::post('event-requests/{event_request}/review', [EventRequestController::class, 'review']);

        // Pedidos de mandado: o agente instrui, a supervisão assina.
        Route::get('warrants', [WarrantController::class, 'index']);
        Route::post('warrants', [WarrantController::class, 'store']);
        Route::post('warrants/{warrant}/open', [WarrantController::class, 'open']);
        Route::post('warrants/{warrant}/messages', [WarrantController::class, 'message']);
        Route::post('warrants/{warrant}/complete', [WarrantController::class, 'complete']);
        Route::delete('warrants/{warrant}', [WarrantController::class, 'destroy']);

        // Medidas de coação: aplicar, prolongar e registar as apresentações.
        Route::post('coercion-measures', [CoercionMeasureController::class, 'store']);
        Route::put('coercion-measures/{coercionMeasure}', [CoercionMeasureController::class, 'update']);
        Route::post('coercion-measures/{coercionMeasure}/checkin', [CoercionMeasureController::class, 'checkin']);
        Route::delete('coercion-measures/{coercionMeasure}/checkin/{day}', [CoercionMeasureController::class, 'removeCheckin']);

        // Notícias: escrever é para a supervisão e para Relações Públicas — o
        // controlador é que decide se sai publicada ou fica pendente.
        Route::apiResource('news', NewsController::class)->only(['store', 'update', 'destroy']);

        // Notificações do portal — cada agente só mexe nas suas.
        Route::get('notifications', [NotificationController::class, 'index']);
        Route::post('notifications/read-all', [NotificationController::class, 'readAll']);
        Route::post('notifications/{notification}/read', [NotificationController::class, 'read']);
        Route::delete('notifications/clear', [NotificationController::class, 'clear']);
        Route::delete('notifications/{notification}', [NotificationController::class, 'destroy']);

        // Bodycams: qualquer agente submete; o index já devolve só as próprias
        // a quem não é supervisão (a filtragem é feita no controlador).
        Route::apiResource('bodycams', BodycamController::class)->only(['index', 'store', 'update', 'destroy']);
        Route::post('uploads/civilian-photo', [UploadController::class, 'civilianPhoto']);
        Route::post('uploads/bodycam-video', [UploadController::class, 'bodycamVideo']);

        // Registo automóvel: qualquer agente consulta e regista; apagar é da supervisão.
        Route::get('civilian-vehicles', [CivilianVehicleController::class, 'index']);
        Route::get('civilian-vehicles/{civilian_vehicle}', [CivilianVehicleController::class, 'show']);
        Route::post('civilian-vehicles', [CivilianVehicleController::class, 'store']);
        Route::put('civilian-vehicles/{civilian_vehicle}', [CivilianVehicleController::class, 'update']);

        // Relatórios de patrulha
        Route::get('patrol-reports', [PatrolReportController::class, 'index']);
        Route::post('patrol-reports', [PatrolReportController::class, 'store']);
        Route::put('patrol-reports/{patrolReport}', [PatrolReportController::class, 'update']);
        Route::delete('patrol-reports/{patrolReport}', [PatrolReportController::class, 'destroy']);

        // -------------------------------------------------------------
        //  SUPERVISÃO (patentes de comando) — aprovar, validar, arbitrar
        // -------------------------------------------------------------
        Route::middleware('rank:command')->group(function () {
            // Candidaturas: quem as vê no painel tem de poder abrir os anexos.
            // Estavam em 'news' (Chefe/Comandante/Tenente/Sargento), o que deixava
            // um Coordenador a ver a lista e a levar 403 ao abrir o documento.
            Route::apiResource('recruitment', RecruitmentApplicationController::class)->only(['index', 'show', 'update', 'destroy']);
            // Conversa com o candidato — do lado do comando.
            Route::post('recruitment/{recruitment}/messages', [RecruitmentApplicationController::class, 'message']);
            // Anular o último passo (decisão por engano).
            Route::post('recruitment/{recruitment}/undo', [RecruitmentApplicationController::class, 'anular']);
            // Janela de candidaturas: abre por um período e fecha-se sozinha.
            Route::put('recruitment-window', [SettingController::class, 'recruitmentWindow']);
            Route::put('alert', [AlertController::class, 'update']);
            Route::apiResource('vehicles', VehicleController::class)->only(['store', 'update', 'destroy']);
            Route::apiResource('penal-articles', PenalArticleController::class)->only(['store', 'update', 'destroy']);

            // Validação de civis e de profissionais do foro
            Route::get('civilians/{civilian}/related', [CivilianController::class, 'related']); // o que fica afetado ao apagar
            Route::apiResource('civilians', CivilianController::class)->only(['update', 'destroy']);
            Route::post('civilians/{civilian}/reset-password', [CivilianController::class, 'resetPassword']);
            Route::apiResource('civilian-vehicles', CivilianVehicleController::class)->only(['destroy']);
            Route::apiResource('legal-professionals', LegalProfessionalController::class)->only(['update', 'destroy']);
            Route::post('legal-professionals/{legalProfessional}/reset-password', [LegalProfessionalController::class, 'resetPassword']);

            // Manual de Operações, fardamento e códigos de comunicação
            Route::apiResource('mop-sections', MopSectionController::class)->only(['store', 'update', 'destroy']);
            Route::apiResource('uniform-entries', UniformEntryController::class)->only(['store', 'update', 'destroy']);
            Route::apiResource('comm-codes', CommCodeController::class)->only(['store', 'update', 'destroy']);

            // Formação: certificados, exames e calendário
            Route::apiResource('certificates', CertificateController::class)->only(['store', 'update', 'destroy']);
            Route::apiResource('exam-requests', ExamRequestController::class)->only(['update', 'destroy']);
            Route::delete('training-events/{training_event}', [TrainingEventController::class, 'destroy']);

            // Férias/ausências — a aprovação é da supervisão
            Route::apiResource('absence-requests', AbsenceRequestController::class)->only(['update']);

            // Assinar ou recusar um mandado é da supervisão.
            Route::post('warrants/{warrant}/review', [WarrantController::class, 'review']);

            // Sugestões de promoção: propor, votar, debater e decidir.
            Route::get('promotions', [PromotionProposalController::class, 'index']);
            Route::post('promotions', [PromotionProposalController::class, 'store']);
            Route::post('promotions/{promotion}/vote', [PromotionProposalController::class, 'vote']);
            Route::post('promotions/{promotion}/comment', [PromotionProposalController::class, 'comment']);
            Route::post('promotions/{promotion}/decide', [PromotionProposalController::class, 'decide']);
            Route::delete('promotions/{promotion}', [PromotionProposalController::class, 'destroy']);
            Route::delete('coercion-measures/{coercionMeasure}', [CoercionMeasureController::class, 'destroy']);

            // Reposições de password de agentes
            Route::get('password-reset-requests', [PasswordResetRequestController::class, 'index']);
            Route::put('password-reset-requests/{passwordResetRequest}', [PasswordResetRequestController::class, 'update']);

            // Registo de atividade (auditoria)
            Route::get('audit-logs', [AuditLogController::class, 'index']);
        });

        // -------------------------------------------------------------
        //  COMUNICAÇÃO (Chefe/Comandante/Tenente/Sargento)
        // -------------------------------------------------------------
        Route::middleware('rank:news')->group(function () {
            // Confirmar/recusar é sempre da supervisão.
            Route::post('news/{news}/review', [NewsController::class, 'review']);

        });

        // -------------------------------------------------------------
        //  CHEFIA (Chefe/Comandante) — efetivo, unidades e definições
        // -------------------------------------------------------------
        Route::middleware('rank:manage')->group(function () {
            Route::apiResource('officers', OfficerController::class)->only(['store', 'update', 'destroy']);
            // Reposicao de password sem o agente ter de a pedir.
            Route::post('officers/{officer}/reset-password', [OfficerController::class, 'resetPassword']);
            Route::apiResource('units', UnitController::class)->only(['store', 'update', 'destroy']);
            Route::put('settings', [SettingController::class, 'update']);
        });
    });
});
