<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->unsignedBigInteger('admin_auth_version')->default(0);
        });
        Schema::table('admin_audit_logs', function (Blueprint $table): void {
            // Keep the subject ID as a historical reference after the account is deleted.
            $table->dropForeign(['user_id']);
        });
    }

    public function down(): void
    {
        Schema::table('admin_audit_logs', function (Blueprint $table): void {
            $table->foreign('user_id')->references('id')->on('users')->restrictOnDelete();
        });
        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn('admin_auth_version');
        });
    }
};
