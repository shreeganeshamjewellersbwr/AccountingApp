CREATE TABLE "suppliers" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "suppliers_name_idx" ON "suppliers" USING btree (lower("name"));--> statement-breakpoint
-- suppliers already written on stock start the list
INSERT INTO "suppliers" ("name")
SELECT DISTINCT ON (lower(n)) n FROM (SELECT "id", regexp_replace(trim("supplier"), '\s+', ' ', 'g') AS n FROM "items") s
WHERE n <> '' ORDER BY lower(n), "id";
