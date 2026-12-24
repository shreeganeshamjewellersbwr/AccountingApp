-- One time, asked for by the owner on 24 Dec 2026: clear the daily expenses. A copy is kept.
-- Only expenses entered before the request.
CREATE TABLE "backup_expenses_20261224" AS SELECT * FROM "expenses" WHERE "created_at" < '2026-12-24T06:40:10Z';
--> statement-breakpoint
DELETE FROM "expenses" WHERE "id" IN (SELECT "id" FROM "backup_expenses_20261224");
