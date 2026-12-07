<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Formulário de candidatura reorganizado.
 *
 * - `phone`: contacto telefónico do candidato.
 * - `presentation`: apresentação pessoal (percurso e experiências anteriores).
 *   Substitui a antiga "experiência profissional", que fica para as
 *   candidaturas que já a tinham.
 * - `objectives`: expectativas e objetivos caso integre o departamento.
 * - `documents`: os anexos, cada um com o seu tipo — identificação e carta de
 *   condução (obrigatórios), CV, certificados e outros (opcionais). O exame
 *   psicotécnico e os "documentos complementares" ficam para as antigas.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('recruitment_applications', function (Blueprint $table) {
            $table->string('phone', 40)->nullable()->after('age');
            $table->text('presentation')->nullable()->after('education');
            $table->text('objectives')->nullable()->after('motivations');
            $table->longText('documents')->nullable()->after('docs_file');
        });
    }

    public function down(): void
    {
        Schema::table('recruitment_applications', function (Blueprint $table) {
            $table->dropColumn(['phone', 'presentation', 'objectives', 'documents']);
        });
    }
};
