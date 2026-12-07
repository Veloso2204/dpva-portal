<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('penal_articles', function (Blueprint $table) {
            if (! Schema::hasColumn('penal_articles', 'body')) {
                $table->text('body')->nullable()->after('title');
            }
        });
    }

    public function down(): void
    {
        Schema::table('penal_articles', function (Blueprint $table) {
            if (Schema::hasColumn('penal_articles', 'body')) {
                $table->dropColumn('body');
            }
        });
    }
};
