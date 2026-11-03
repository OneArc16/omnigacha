-- CreateEnum
CREATE TYPE "public"."LightConeEffectStat" AS ENUM ('HP_PERCENT', 'ATK_PERCENT', 'DEF_PERCENT', 'SPEED_PERCENT', 'SPEED_FLAT', 'CRIT_RATE', 'CRIT_DAMAGE', 'BREAK_EFFECT', 'ENERGY_REGEN_RATE', 'EFFECT_HIT_RATE', 'EFFECT_RES', 'OUTGOING_HEALING', 'DMG_BONUS', 'DOT_BONUS', 'DEF_IGNORE', 'RES_PEN', 'DEF_REDUCTION', 'VULNERABILITY');

-- CreateEnum
CREATE TYPE "public"."LightConeEffectCondition" AS ENUM ('ALWAYS', 'CONDITIONAL');

-- CreateEnum
CREATE TYPE "public"."LightConeEffectTarget" AS ENUM ('WEARER', 'ALL_ALLIES', 'OTHER_ALLY', 'ENEMIES');

-- AlterTable
ALTER TABLE "public"."Character" ALTER COLUMN "baseCritRate" SET DEFAULT 0.05,
ALTER COLUMN "baseCritDamage" SET DEFAULT 0.5;

-- CreateTable
CREATE TABLE "public"."LightConeEffect" (
    "id" SERIAL NOT NULL,
    "lightConeId" INTEGER NOT NULL,
    "stat" "public"."LightConeEffectStat" NOT NULL,
    "condition" "public"."LightConeEffectCondition" NOT NULL,
    "target" "public"."LightConeEffectTarget" NOT NULL,
    "values" DOUBLE PRECISION[],
    "note" TEXT,
    "sortOrder" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LightConeEffect_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LightConeEffect_lightConeId_sortOrder_key" ON "public"."LightConeEffect"("lightConeId", "sortOrder");

-- AddForeignKey
ALTER TABLE "public"."LightConeEffect" ADD CONSTRAINT "LightConeEffect_lightConeId_fkey" FOREIGN KEY ("lightConeId") REFERENCES "public"."LightCone"("id") ON DELETE CASCADE ON UPDATE CASCADE;

