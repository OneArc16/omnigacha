-- Light cone base stats at max level, imported from the "Conos de luz" sheet.
-- Nullable so cones created from the admin panel without stats stay valid.
ALTER TABLE "public"."LightCone" ADD COLUMN "baseAtk" INTEGER,
ADD COLUMN "baseDef" INTEGER,
ADD COLUMN "baseHp" INTEGER;
