-- One time, asked for by the owner on 23 Dec 2026: remove the test stock before the real stock is
-- added. Bills stay (their lines keep the text and lose the link). Copies are kept in two backup
-- tables. Only entries added before the request, so real stock added meanwhile is not touched.
CREATE TABLE "backup_items_20261223" AS SELECT * FROM "items" WHERE "created_at" < '2026-12-23T10:13:57Z';
--> statement-breakpoint
CREATE TABLE "backup_stock_moves_20261223" AS SELECT * FROM "stock_moves" WHERE "item_id" IN (SELECT "id" FROM "backup_items_20261223");
--> statement-breakpoint
DELETE FROM "items" WHERE "id" IN (SELECT "id" FROM "backup_items_20261223");
--> statement-breakpoint
-- tag numbers start again at 0001 (only when nothing is left)
UPDATE "settings" SET "tag_seq" = 1 WHERE "id" = 1 AND NOT EXISTS (SELECT 1 FROM "items");
