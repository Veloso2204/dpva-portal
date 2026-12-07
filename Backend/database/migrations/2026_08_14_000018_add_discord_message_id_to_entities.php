<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['appointments', 'complaints', 'impounded_vehicles'] as $table) {
            if (Schema::hasTable($table) && ! Schema::hasColumn($table, 'discord_message_id')) {
                Schema::table($table, function (Blueprint $t) {
                    $t->string('discord_message_id')->nullable();
                });
            }
        }
    }

    public function down(): void
    {
        foreach (['appointments', 'complaints', 'impounded_vehicles'] as $table) {
            if (Schema::hasColumn($table, 'discord_message_id')) {
                Schema::table($table, function (Blueprint $t) {
                    $t->dropColumn('discord_message_id');
                });
            }
        }
    }
};
