<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('patrol_reports', function (Blueprint $table) {
            $table->id();
            $table->string('officer_name');
            $table->dateTime('entry_at');
            $table->dateTime('exit_at');
            $table->string('patrol_type')->default('Normal');
            $table->string('zone')->nullable();
            $table->decimal('zone_x', 5, 2)->nullable();
            $table->decimal('zone_y', 5, 2)->nullable();
            $table->string('vehicles')->nullable();
            $table->string('accompanied_by')->nullable();
            $table->text('description')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('patrol_reports');
    }
};
