-- New segments (Dec 2026 lists). Ids kept: jhewar = Zewar, gold = Gold Foil, mrp = MRP Jewellery.
-- Old "gifting" held bartan, zewar murti and 999 coins (sold by weight); old "mrp" held German silver (now Gifting).
-- Order matters: empty old gifting first, then move old mrp into gifting.

-- coins: "999 Coin 10 gm" -> Silver Coin "Coin 10 g"
UPDATE "items" SET "type" = 'coin', "category" = regexp_replace("category", '^999 Coin (\d+) gm$', 'Coin \1 g')
  WHERE "type" = 'gifting' AND "category" ILIKE '999 Coin%';
--> statement-breakpoint
UPDATE "bill_lines" SET "type" = 'coin', "product" = regexp_replace("product", '^999 Coin (\d+) gm$', 'Coin \1 g')
  WHERE "type" = 'gifting' AND "product" ILIKE '999 Coin%';
--> statement-breakpoint
-- zewar murti from the old gifting list -> Zewar "Murti ..."
UPDATE "items" SET "type" = 'jhewar', "category" = 'Murti ' || "category"
  WHERE "type" = 'gifting' AND "category" IN ('Ganesh Laxmi', 'Ganesh Ji', 'Laxmi Ji', 'Krishna Ji');
--> statement-breakpoint
UPDATE "bill_lines" SET "type" = 'jhewar', "product" = 'Murti ' || "product"
  WHERE "type" = 'gifting' AND "product" IN ('Ganesh Laxmi', 'Ganesh Ji', 'Laxmi Ji', 'Krishna Ji');
--> statement-breakpoint
-- the rest of old gifting -> Bartan
UPDATE "items" SET "type" = 'bartan' WHERE "type" = 'gifting';
--> statement-breakpoint
UPDATE "bill_lines" SET "type" = 'bartan' WHERE "type" = 'gifting';
--> statement-breakpoint
UPDATE "products" p SET "type" = 'bartan' WHERE p."type" = 'gifting'
  AND NOT EXISTS (SELECT 1 FROM "products" q WHERE q."type" = 'bartan' AND lower(q."name") = lower(p."name"));
--> statement-breakpoint
DELETE FROM "products" WHERE "type" = 'gifting';
--> statement-breakpoint
-- old MRP (German silver) -> Gifting
UPDATE "items" SET "type" = 'gifting' WHERE "type" = 'mrp';
--> statement-breakpoint
UPDATE "bill_lines" SET "type" = 'gifting' WHERE "type" = 'mrp';
--> statement-breakpoint
UPDATE "products" p SET "type" = 'gifting' WHERE p."type" = 'mrp'
  AND NOT EXISTS (SELECT 1 FROM "products" q WHERE q."type" = 'gifting' AND lower(q."name") = lower(p."name"));
--> statement-breakpoint
DELETE FROM "products" WHERE "type" = 'mrp';
