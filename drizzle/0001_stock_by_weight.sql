CREATE TABLE "stock_moves" (
	"id" serial PRIMARY KEY NOT NULL,
	"item_id" integer NOT NULL,
	"bill_id" integer NOT NULL,
	"bill_line_id" integer,
	"wt" numeric(10, 3) DEFAULT 0 NOT NULL,
	"pcs" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "items" ADD COLUMN "type" text DEFAULT '925' NOT NULL;--> statement-breakpoint
ALTER TABLE "items" ADD COLUMN "sold_wt" numeric(10, 3) DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "items" ADD COLUMN "sold_pcs" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "stock_moves" ADD CONSTRAINT "stock_moves_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_moves" ADD CONSTRAINT "stock_moves_bill_id_bills_id_fk" FOREIGN KEY ("bill_id") REFERENCES "public"."bills"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_moves" ADD CONSTRAINT "stock_moves_bill_line_id_bill_lines_id_fk" FOREIGN KEY ("bill_line_id") REFERENCES "public"."bill_lines"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "stock_moves_item_idx" ON "stock_moves" USING btree ("item_id");--> statement-breakpoint
CREATE INDEX "stock_moves_bill_idx" ON "stock_moves" USING btree ("bill_id");--> statement-breakpoint
CREATE INDEX "items_type_category_idx" ON "items" USING btree ("type","category");--> statement-breakpoint
UPDATE "items" SET "type" = CASE WHEN "purity" = 92.5 THEN '925' ELSE 'jhewar' END;--> statement-breakpoint
UPDATE "items" SET "sold_wt" = "net_wt", "sold_pcs" = "pcs" WHERE "status" = 'sold';
