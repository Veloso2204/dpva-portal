<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Códigos de validação presencial de cidadãos.
 *
 * Quando não há supervisão de serviço, o cidadão gera um código no seu portal
 * e dita-o ao agente. A tabela guarda o código cifrado, o prazo e — depois de
 * usado — quem o usou: é o registo que permite auditar o recurso ao bypass.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('civilian_validation_codes', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('civilian_id')->index();
            $table->string('code_hash');
            $table->timestamp('expires_at');
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->timestamp('consumed_at')->nullable();
            $table->unsignedBigInteger('officer_id')->nullable();
            $table->string('officer_name', 120)->nullable();
            // Havia mesmo supervisão ao serviço no momento do bypass?
            $table->boolean('supervision_on_duty')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('civilian_validation_codes');
    }
};
