-- Move delivery countries (and their VAT rates) from a hard-coded enum into a reference table.

CREATE TABLE "countries" (
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "vatRateBp" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "countries_pkey" PRIMARY KEY ("code")
);

-- Backfill the two countries that were previously supported.
INSERT INTO "countries" ("code", "name", "vatRateBp", "active") VALUES
  ('GB', 'United Kingdom', 2000, true),
  ('IE', 'Ireland', 2300, true);

-- Enum -> text, preserving existing values.
ALTER TABLE "customers" ALTER COLUMN "deliveryCountry" TYPE TEXT USING "deliveryCountry"::text;
ALTER TABLE "orders" ALTER COLUMN "deliveryCountry" TYPE TEXT USING "deliveryCountry"::text;

DROP TYPE "Country";

ALTER TABLE "customers"
  ADD CONSTRAINT "customers_deliveryCountry_fkey"
  FOREIGN KEY ("deliveryCountry") REFERENCES "countries"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "orders"
  ADD CONSTRAINT "orders_deliveryCountry_fkey"
  FOREIGN KEY ("deliveryCountry") REFERENCES "countries"("code") ON DELETE RESTRICT ON UPDATE CASCADE;
