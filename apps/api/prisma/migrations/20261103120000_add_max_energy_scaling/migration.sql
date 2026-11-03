-- CreateEnum
CREATE TYPE "public"."LightConeEffectScaling" AS ENUM ('MAX_ENERGY');

-- AlterTable
ALTER TABLE "public"."Character" ADD COLUMN     "maxEnergy" INTEGER;

-- AlterTable
ALTER TABLE "public"."LightConeEffect" ADD COLUMN     "scalesWith" "public"."LightConeEffectScaling",
ADD COLUMN     "scalingCap" DOUBLE PRECISION;

