<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('exam_requests', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('officer_id')->nullable();
            $table->string('officer_name');
            $table->dateTime('preferred_at')->nullable();
            $table->text('notes')->nullable();
            $table->string('status')->default('Pendente'); // Pendente / Agendado / Recusado / Concluído
            $table->string('examiner')->nullable();
            $table->dateTime('scheduled_at')->nullable();
            $table->string('handled_by')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('exam_requests');
    }
};
