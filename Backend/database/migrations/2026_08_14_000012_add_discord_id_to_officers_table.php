<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('officers', function (Blueprint $table) {
            if (! Schema::hasColumn('officers', 'discord_id')) {
                $table->string('discord_id')->nullable()->after('email');
            }
        });
    }

    public function down(): void
    {
        Schema::table('officers', function (Blueprint $table) {
            if (Schema::hasColumn('officers', 'discord_id')) {
                $table->dropColumn('discord_id');
            }
        });
    }
};
