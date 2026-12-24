-- One time, asked for by the owner on 24 Dec 2026: clear all stock and all bills, and start tag and
-- bill numbers again at 1. Copies are kept in four backup tables. Only entries made before the
-- request, so anything added meanwhile is not touched (numbers then go on from it).
CREATE TABLE "backup_items_20261224" AS SELECT * FROM "items" WHERE "created_at" < '2026-12-24T06:34:46Z';
--> statement-breakpoint
CREATE TABLE "backup_bills_20261224" AS SELECT * FROM "bills" WHERE "created_at" < '2026-12-24T06:34:46Z';
--> statement-breakpoint
CREATE TABLE "backup_bill_lines_20261224" AS SELECT * FROM "bill_lines" WHERE "bill_id" IN (SELECT "id" FROM "backup_bills_20261224");
--> statement-breakpoint
CREATE TABLE "backup_stock_moves_20261224" AS SELECT * FROM "stock_moves" WHERE "item_id" IN (SELECT "id" FROM "backup_items_20261224") OR "bill_id" IN (SELECT "id" FROM "backup_bills_20261224");
--> statement-breakpoint
DELETE FROM "bills" WHERE "id" IN (SELECT "id" FROM "backup_bills_20261224");
--> statement-breakpoint
DELETE FROM "items" WHERE "id" IN (SELECT "id" FROM "backup_items_20261224");
--> statement-breakpoint
UPDATE "settings" SET "tag_seq" = 1 WHERE "id" = 1 AND NOT EXISTS (SELECT 1 FROM "items");
--> statement-breakpoint
UPDATE "settings" SET "bill_seq" = 1 WHERE "id" = 1 AND NOT EXISTS (SELECT 1 FROM "bills");
