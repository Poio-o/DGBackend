ALTER TABLE "users"
ADD COLUMN "free_currency" INTEGER NOT NULL DEFAULT 500,
ADD COLUMN "premium_currency" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "selected_background" VARCHAR(50) NOT NULL DEFAULT 'DefaultFarm',
ADD COLUMN "daily_nfc_trades_left" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "monthly_web_trades_left" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN "last_trade_reset_date" TIMESTAMP(3);

CREATE TABLE "digimon_species" (
    "species_id" VARCHAR(50) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "generation" VARCHAR(50) NOT NULL,
    "attribute" VARCHAR(50) NOT NULL,
    "type" VARCHAR(100) NOT NULL,
    "sprite_url" VARCHAR(255) NOT NULL,
    "full_image_url" VARCHAR(255),
    "base_hp" INTEGER NOT NULL,
    "base_sp" INTEGER NOT NULL,
    "base_atk" INTEGER NOT NULL,
    "base_def" INTEGER NOT NULL,
    "base_int" INTEGER NOT NULL,
    "base_spi" INTEGER NOT NULL,
    "base_spd" INTEGER NOT NULL,
    "description" TEXT,

    CONSTRAINT "digimon_species_pkey" PRIMARY KEY ("species_id")
);

CREATE TABLE "evolution_paths" (
    "id" SERIAL NOT NULL,
    "from_species_id" VARCHAR(50) NOT NULL,
    "to_species_id" VARCHAR(50) NOT NULL,
    "min_level" INTEGER NOT NULL DEFAULT 1,
    "min_friendship" INTEGER NOT NULL DEFAULT 0,
    "min_hp" INTEGER NOT NULL DEFAULT 0,
    "min_sp" INTEGER NOT NULL DEFAULT 0,
    "min_atk" INTEGER NOT NULL DEFAULT 0,
    "min_def" INTEGER NOT NULL DEFAULT 0,
    "min_int" INTEGER NOT NULL DEFAULT 0,
    "min_spi" INTEGER NOT NULL DEFAULT 0,
    "min_spd" INTEGER NOT NULL DEFAULT 0,
    "required_item_id" VARCHAR(50),

    CONSTRAINT "evolution_paths_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "user_digimons" (
    "digimon_id" VARCHAR(36) NOT NULL,
    "user_id" TEXT NOT NULL,
    "species_id" VARCHAR(50) NOT NULL,
    "nickname" VARCHAR(50) NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 1,
    "current_exp" INTEGER NOT NULL DEFAULT 0,
    "friendship" INTEGER NOT NULL DEFAULT 0,
    "base_hp" INTEGER NOT NULL,
    "base_sp" INTEGER NOT NULL,
    "base_atk" INTEGER NOT NULL,
    "base_def" INTEGER NOT NULL,
    "base_int" INTEGER NOT NULL,
    "base_spi" INTEGER NOT NULL,
    "base_spd" INTEGER NOT NULL,
    "np_hp" INTEGER NOT NULL,
    "np_sp" INTEGER NOT NULL,
    "np_atk" INTEGER NOT NULL,
    "np_def" INTEGER NOT NULL,
    "np_int" INTEGER NOT NULL,
    "np_spi" INTEGER NOT NULL,
    "np_spd" INTEGER NOT NULL,
    "bonus_hp" INTEGER NOT NULL DEFAULT 0,
    "bonus_sp" INTEGER NOT NULL DEFAULT 0,
    "bonus_atk" INTEGER NOT NULL DEFAULT 0,
    "bonus_def" INTEGER NOT NULL DEFAULT 0,
    "bonus_int" INTEGER NOT NULL DEFAULT 0,
    "bonus_spi" INTEGER NOT NULL DEFAULT 0,
    "bonus_spd" INTEGER NOT NULL DEFAULT 0,
    "weight" INTEGER NOT NULL DEFAULT 10,
    "hunger" INTEGER NOT NULL DEFAULT 100,
    "fatigue" INTEGER NOT NULL DEFAULT 0,
    "is_walking" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "user_digimons_pkey" PRIMARY KEY ("digimon_id")
);

CREATE TABLE "items_catalog" (
    "item_id" VARCHAR(50) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "category" VARCHAR(30) NOT NULL,
    "description" TEXT NOT NULL,
    "icon_url" VARCHAR(255) NOT NULL,
    "is_stackable" BOOLEAN NOT NULL DEFAULT true,
    "max_stack" INTEGER NOT NULL DEFAULT 99,
    "usable_platform" VARCHAR(20) NOT NULL DEFAULT 'AMBAS',
    "price" INTEGER NOT NULL DEFAULT 0,
    "hunger_restored" INTEGER NOT NULL DEFAULT 0,
    "friendship_gain" INTEGER NOT NULL DEFAULT 0,
    "fatigue_restored" INTEGER NOT NULL DEFAULT 0,
    "weight_change" INTEGER NOT NULL DEFAULT 0,
    "stat_boost_type" VARCHAR(10) NOT NULL DEFAULT 'NINGUNA',
    "stat_boost_value" INTEGER NOT NULL DEFAULT 0,
    "walk_multiplier" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "walk_duration_steps" INTEGER NOT NULL DEFAULT 0,
    "steps_to_hatch" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "items_catalog_pkey" PRIMARY KEY ("item_id")
);

CREATE TABLE "user_inventory" (
    "id" SERIAL NOT NULL,
    "user_id" TEXT NOT NULL,
    "item_id" VARCHAR(50) NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "user_inventory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "user_encyclopedia" (
    "user_id" TEXT NOT NULL,
    "species_id" VARCHAR(50) NOT NULL,
    "is_unlocked" BOOLEAN NOT NULL DEFAULT false,
    "unlocked_at" TIMESTAMP(3),

    CONSTRAINT "user_encyclopedia_pkey" PRIMARY KEY ("user_id", "species_id")
);

CREATE TABLE "incubator_slots" (
    "id" SERIAL NOT NULL,
    "user_id" TEXT NOT NULL,
    "slot_number" INTEGER NOT NULL,
    "egg_item_id" VARCHAR(50),
    "placed_at" TIMESTAMP(3),
    "hatch_ready_at" TIMESTAMP(3),
    "steps_contributed" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "incubator_slots_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "walk_logs" (
    "session_id" VARCHAR(50) NOT NULL,
    "user_id" TEXT NOT NULL,
    "steps_count" INTEGER NOT NULL,
    "start_time" BIGINT NOT NULL,
    "end_time" BIGINT NOT NULL,
    "exp_gained" INTEGER NOT NULL DEFAULT 0,
    "friendship_gained" INTEGER NOT NULL DEFAULT 0,
    "synced_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "walk_logs_pkey" PRIMARY KEY ("session_id")
);

CREATE TABLE "trades" (
    "id" VARCHAR(36) NOT NULL,
    "sender_user_id" TEXT NOT NULL,
    "receiver_user_id" TEXT NOT NULL,
    "sender_digimon_id" VARCHAR(36) NOT NULL,
    "receiver_digimon_id" VARCHAR(36) NOT NULL,
    "trade_type" VARCHAR(10) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "trades_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "evolution_paths_from_species_id_idx" ON "evolution_paths"("from_species_id");
CREATE INDEX "evolution_paths_to_species_id_idx" ON "evolution_paths"("to_species_id");
CREATE INDEX "user_digimons_user_id_idx" ON "user_digimons"("user_id");
CREATE INDEX "user_digimons_species_id_idx" ON "user_digimons"("species_id");
CREATE INDEX "user_inventory_user_id_idx" ON "user_inventory"("user_id");
CREATE INDEX "user_inventory_item_id_idx" ON "user_inventory"("item_id");
CREATE UNIQUE INDEX "user_inventory_user_id_item_id_key" ON "user_inventory"("user_id", "item_id");
CREATE UNIQUE INDEX "incubator_slots_user_id_slot_number_key" ON "incubator_slots"("user_id", "slot_number");
CREATE INDEX "walk_logs_user_id_idx" ON "walk_logs"("user_id");
CREATE INDEX "trades_sender_user_id_idx" ON "trades"("sender_user_id");
CREATE INDEX "trades_receiver_user_id_idx" ON "trades"("receiver_user_id");

ALTER TABLE "evolution_paths" ADD CONSTRAINT "evolution_paths_from_species_id_fkey" FOREIGN KEY ("from_species_id") REFERENCES "digimon_species"("species_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "evolution_paths" ADD CONSTRAINT "evolution_paths_to_species_id_fkey" FOREIGN KEY ("to_species_id") REFERENCES "digimon_species"("species_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_digimons" ADD CONSTRAINT "user_digimons_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_digimons" ADD CONSTRAINT "user_digimons_species_id_fkey" FOREIGN KEY ("species_id") REFERENCES "digimon_species"("species_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "user_inventory" ADD CONSTRAINT "user_inventory_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_inventory" ADD CONSTRAINT "user_inventory_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "items_catalog"("item_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_encyclopedia" ADD CONSTRAINT "user_encyclopedia_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_encyclopedia" ADD CONSTRAINT "user_encyclopedia_species_id_fkey" FOREIGN KEY ("species_id") REFERENCES "digimon_species"("species_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "incubator_slots" ADD CONSTRAINT "incubator_slots_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "walk_logs" ADD CONSTRAINT "walk_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "trades" ADD CONSTRAINT "trades_sender_user_id_fkey" FOREIGN KEY ("sender_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "trades" ADD CONSTRAINT "trades_receiver_user_id_fkey" FOREIGN KEY ("receiver_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
