<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Imagens na conversa da marcação.
 *
 * A imagem vai embutida (data URL), como já acontece nas notícias e nas fotos
 * dos civis: sobrevive aos deploys sem depender de armazenamento de ficheiros.
 * Com imagem, o texto passa a ser opcional.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('appointment_messages', function (Blueprint $table) {
            $table->text('image_url')->nullable()->after('body');
        });

        DB::statement('ALTER TABLE appointment_messages ALTER COLUMN body DROP NOT NULL');
    }

    public function down(): void
    {
        DB::table('appointment_messages')->whereNull('body')->update(['body' => '']);
        DB::statement('ALTER TABLE appointment_messages ALTER COLUMN body SET NOT NULL');

        Schema::table('appointment_messages', function (Blueprint $table) {
            $table->dropColumn('image_url');
        });
    }
};
