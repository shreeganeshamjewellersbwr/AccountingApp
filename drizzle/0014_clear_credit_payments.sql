-- One time, asked for by the owner on 24 Dec 2026: clear the old credit payments, whose bills were
-- cleared in 0013. A copy is kept. Only payments entered before the request.
CREATE TABLE "backup_payments_20261224" AS SELECT * FROM "payments" WHERE "created_at" < '2026-12-24T06:37:28Z';
--> statement-breakpoint
DELETE FROM "payments" WHERE "id" IN (SELECT "id" FROM "backup_payments_20261224");
