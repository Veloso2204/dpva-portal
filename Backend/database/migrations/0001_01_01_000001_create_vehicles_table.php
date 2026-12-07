<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('vehicles', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('unit');
            $table->string('category');
            $table->unsignedInteger('top_speed')->default(0);
            $table->string('operation');
            $table->unsignedInteger('crew')->default(1);
            $table->text('description')->nullable();
            $table->longText('photo_url')->nullable();
            $table->string('accent')->default('#3b82f6');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vehicles');
    }
};
