<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('officers', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('rank');
            $table->string('badge')->unique();
            $table->string('division');
            $table->json('units')->nullable();
            $table->string('status')->default('EM SERVIÇO');
            $table->string('photo')->default('#1c3160'); // cor de fallback do avatar
            $table->longText('photo_url')->nullable();    // data URL da foto (.png/.jpg)
            $table->text('bio')->nullable();
            $table->date('joined')->nullable();
            $table->enum('role', ['admin', 'agent'])->default('agent');
            $table->string('username')->unique();
            $table->string('uid')->nullable()->unique(); // identificador único (mostrado no perfil)
            $table->string('email')->nullable()->unique();
            $table->string('password'); // mock (texto simples)
            $table->boolean('is_fto')->default(false);
            $table->boolean('is_provisional')->default(false);
            $table->boolean('must_change_password')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('officers');
    }
};
