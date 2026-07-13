<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('medicine', function (Blueprint $table) {
            $table->string('MCode', 100)->primary();
            $table->string('MName', 100);
            $table->string('MCategory', 100);
            $table->decimal('MPrice', 10, 2);
            $table->integer('MStock');
            $table->boolean('MAvailability')->default(true);
            $table->timestamp('MStart_Validation')->nullable();
            $table->timestamp('MEnd_Validation')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('medicine');
    }
};
