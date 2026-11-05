-- Roster entries store only the stats the user provided; catalog defaults are
-- derived on read. Moves the remaining legacy column values into `stats`,
-- removes stored catalog defaults, then drops the legacy flat stat columns.

-- 1. Backfill legacy column values missing from `stats` as legacy_migrated.
--    Reads used them as user values unless the key was sourced catalog_default,
--    so those are skipped; an existing user source is kept.
WITH "legacy" AS (
  SELECT
    uc."id",
    l."key",
    l."value"
  FROM "UserCharacter" uc
  CROSS JOIN LATERAL (
    VALUES
      ('hp', to_jsonb(uc."hp")),
      ('atk', to_jsonb(uc."atk")),
      ('def', to_jsonb(uc."def")),
      ('speed', to_jsonb(uc."speed")),
      ('crit_rate', to_jsonb(uc."critRate")),
      ('crit_damage', to_jsonb(uc."critDamage")),
      ('break_effect', to_jsonb(uc."breakEffect")),
      ('energy_regen_rate', to_jsonb(uc."energyRegenRate")),
      ('effect_hit_rate', to_jsonb(uc."effectHitRate")),
      ('effect_res', to_jsonb(uc."effectRes")),
      ('elemental_dmg_bonus', to_jsonb(uc."elementalDmgBonus"))
  ) AS l("key", "value")
  WHERE l."value" IS NOT NULL
    AND NOT COALESCE(
      jsonb_typeof(uc."stats") = 'object' AND uc."stats" ? l."key",
      false
    )
    AND (
      jsonb_typeof(uc."statSources") IS DISTINCT FROM 'object'
      OR (uc."statSources" ->> l."key") IS DISTINCT FROM 'catalog_default'
    )
),
"backfill" AS (
  SELECT
    "id",
    jsonb_object_agg("key", "value") AS "stats",
    jsonb_object_agg("key", 'legacy_migrated') AS "statSources"
  FROM "legacy"
  GROUP BY "id"
)
UPDATE "UserCharacter" uc
SET
  "stats" = CASE
      WHEN jsonb_typeof(uc."stats") = 'object' THEN uc."stats"
      ELSE '{}'::jsonb
    END || b."stats",
  "statSources" = b."statSources" || CASE
      WHEN jsonb_typeof(uc."statSources") = 'object' THEN uc."statSources"
      ELSE '{}'::jsonb
    END
FROM "backfill" b
WHERE uc."id" = b."id";

-- 2. Strip every key sourced catalog_default from `stats` and `statSources`.
--    Keys without a source are user values and are kept.
WITH "catalogDefaults" AS (
  SELECT
    uc."id",
    array_agg(s."key") AS "keys"
  FROM "UserCharacter" uc
  CROSS JOIN LATERAL jsonb_each_text(
    CASE
      WHEN jsonb_typeof(uc."statSources") = 'object' THEN uc."statSources"
      ELSE '{}'::jsonb
    END
  ) AS s("key", "value")
  WHERE s."value" = 'catalog_default'
  GROUP BY uc."id"
)
UPDATE "UserCharacter" uc
SET
  "stats" = CASE
      WHEN jsonb_typeof(uc."stats") = 'object' THEN uc."stats" - c."keys"
      ELSE uc."stats"
    END,
  "statSources" = uc."statSources" - c."keys"
FROM "catalogDefaults" c
WHERE uc."id" = c."id";

-- 3. Drop the legacy flat stat columns.
ALTER TABLE "UserCharacter"
  DROP COLUMN "hp",
  DROP COLUMN "atk",
  DROP COLUMN "def",
  DROP COLUMN "critRate",
  DROP COLUMN "critDamage",
  DROP COLUMN "breakEffect",
  DROP COLUMN "energyRegenRate",
  DROP COLUMN "effectHitRate",
  DROP COLUMN "effectRes",
  DROP COLUMN "elementalDmgBonus",
  DROP COLUMN "speed";
