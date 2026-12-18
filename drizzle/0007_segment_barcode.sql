ALTER TABLE "segments" ADD COLUMN "barcode" boolean DEFAULT true NOT NULL;--> statement-breakpoint
UPDATE "segments" SET "barcode" = false WHERE "id" = 'jhewar';