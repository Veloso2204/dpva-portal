<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('uniform_entries', function (Blueprint $table) {
            if (! Schema::hasColumn('uniform_entries', 'title')) {
                $table->string('title')->nullable()->after('position');
            }
            if (! Schema::hasColumn('uniform_entries', 'targets')) {
                $table->json('targets')->nullable()->after('title'); // patentes/unidades a que se aplica
            }
            if (! Schema::hasColumn('uniform_entries', 'notes')) {
                $table->text('notes')->nullable()->after('targets'); // observações
            }
            if (! Schema::hasColumn('uniform_entries', 'items')) {
                $table->json('items')->nullable()->after('notes'); // linhas: categoria + modelo/textura (masc/fem)
            }
        });
    }

    public function down(): void
    {
        Schema::table('uniform_entries', function (Blueprint $table) {
            foreach (['title', 'targets', 'notes', 'items'] as $col) {
                if (Schema::hasColumn('uniform_entries', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
