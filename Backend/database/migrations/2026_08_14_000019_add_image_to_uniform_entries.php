<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('uniform_entries', 'image_url')) {
            Schema::table('uniform_entries', function (Blueprint $table) {
                $table->longText('image_url')->nullable(); // data URL da imagem da farda
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('uniform_entries', 'image_url')) {
            Schema::table('uniform_entries', function (Blueprint $table) {
                $table->dropColumn('image_url');
            });
        }
    }
};
