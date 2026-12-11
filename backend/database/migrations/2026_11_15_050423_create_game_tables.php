<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('projects', function (Blueprint $table): void {
            $table->id();
            $table->string('name');
            $table->string('country');
            $table->string('region');
            $table->text('description');
            $table->string('emoji');
            $table->string('flag');
            $table->unsignedBigInteger('goal');
            $table->unsignedBigInteger('initial_amount')->default(0);
            $table->unsignedTinyInteger('return_percent');
            $table->unsignedTinyInteger('luck_stars');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
        Schema::create('spin_logs', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('project_id')->constrained()->restrictOnDelete();
            $table->uuid('request_id');
            $table->unsignedBigInteger('sequence');
            $table->unsignedInteger('bet');
            $table->unsignedBigInteger('raw_payout');
            $table->unsignedBigInteger('payout');
            $table->unsignedBigInteger('donation');
            $table->unsignedTinyInteger('return_percent');
            $table->unsignedInteger('rules_version');
            $table->string('project_name');
            $table->json('result');
            $table->timestamps();
            $table->unique(['user_id', 'request_id']);
            $table->unique(['user_id', 'sequence']);
            $table->index(['user_id', 'created_at']);
            $table->index(['project_id', 'created_at']);
        });
        Schema::create('coin_transactions', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->uuid('request_id');
            $table->string('type', 20);
            $table->bigInteger('amount');
            $table->unsignedBigInteger('balance_after');
            $table->timestamps();
            $table->unique(['user_id', 'request_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('coin_transactions');
        Schema::dropIfExists('spin_logs');
        Schema::dropIfExists('projects');
    }
};
