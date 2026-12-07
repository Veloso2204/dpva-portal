<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('penal_articles', function (Blueprint $table) {
            $table->id();
            $table->string('code');
            $table->string('title');
            $table->string('category');
            $table->string('severity');
            $table->unsignedInteger('fine')->default(0);
            $table->unsignedInteger('jail')->default(0); // meses
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('penal_articles');
    }
};
