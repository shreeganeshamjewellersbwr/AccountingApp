CREATE TABLE "bill_lines" (
	"id" serial PRIMARY KEY NOT NULL,
	"bill_id" integer NOT NULL,
	"item_id" integer,
	"tag" text DEFAULT '' NOT NULL,
	"type" text NOT NULL,
	"product" text NOT NULL,
	"qty" integer DEFAULT 1 NOT NULL,
	"weight" numeric(10, 3) DEFAULT 0 NOT NULL,
	"rate" numeric(12, 2) DEFAULT 0 NOT NULL,
	"labour" numeric(12, 2) DEFAULT 0 NOT NULL,
	"discount" numeric(12, 2) DEFAULT 0 NOT NULL,
	"gross" numeric(12, 2) NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"cost" numeric(12, 2)
);
--> statement-breakpoint
CREATE TABLE "bills" (
	"id" serial PRIMARY KEY NOT NULL,
	"bill_no" integer NOT NULL,
	"bill_date" date NOT NULL,
	"customer_name" text DEFAULT '' NOT NULL,
	"mobile" text DEFAULT '' NOT NULL,
	"customer_key" text DEFAULT '' NOT NULL,
	"item_total" numeric(12, 2) NOT NULL,
	"discount" numeric(12, 2) DEFAULT 0 NOT NULL,
	"payable" numeric(12, 2) NOT NULL,
	"cash" numeric(12, 2) DEFAULT 0 NOT NULL,
	"upi" numeric(12, 2) DEFAULT 0 NOT NULL,
	"bank" numeric(12, 2) DEFAULT 0 NOT NULL,
	"due" numeric(12, 2) DEFAULT 0 NOT NULL,
	"change_returned" numeric(12, 2) DEFAULT 0 NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"cancelled" boolean DEFAULT false NOT NULL,
	"cancelled_at" timestamp with time zone,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bills_bill_no_unique" UNIQUE("bill_no")
);
--> statement-breakpoint
CREATE TABLE "items" (
	"id" serial PRIMARY KEY NOT NULL,
	"tag" text NOT NULL,
	"category" text NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"pcs" integer DEFAULT 1 NOT NULL,
	"size" text DEFAULT '' NOT NULL,
	"gross_wt" numeric(10, 3) NOT NULL,
	"less_wt" numeric(10, 3) DEFAULT 0 NOT NULL,
	"net_wt" numeric(10, 3) NOT NULL,
	"purity" numeric(5, 2) NOT NULL,
	"fine_wt" numeric(10, 3) NOT NULL,
	"labour_type" text DEFAULT 'per_gram' NOT NULL,
	"labour" numeric(12, 2) DEFAULT 0 NOT NULL,
	"stone_charge" numeric(12, 2) DEFAULT 0 NOT NULL,
	"supplier" text DEFAULT '' NOT NULL,
	"purchase_date" date,
	"purchase_bill_no" text DEFAULT '' NOT NULL,
	"purchase_rate_kg" numeric(12, 2),
	"purchase_labour_g" numeric(12, 2),
	"purchase_price" numeric(12, 2),
	"purchase_price_manual" boolean DEFAULT false NOT NULL,
	"fixed_sale_price" numeric(12, 2),
	"note" text DEFAULT '' NOT NULL,
	"photo_url" text,
	"thumb_url" text,
	"status" text DEFAULT 'stock' NOT NULL,
	"bill_id" integer,
	"bill_no" integer,
	"sold_at" timestamp with time zone,
	"label_printed_at" timestamp with time zone,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "items_tag_unique" UNIQUE("tag")
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" serial PRIMARY KEY NOT NULL,
	"customer_name" text DEFAULT '' NOT NULL,
	"mobile" text DEFAULT '' NOT NULL,
	"customer_key" text NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"mode" text DEFAULT 'cash' NOT NULL,
	"pay_date" date NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "photos" (
	"id" serial PRIMARY KEY NOT NULL,
	"mime" text DEFAULT 'image/jpeg' NOT NULL,
	"data" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" serial PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rates" (
	"rate_date" date PRIMARY KEY NOT NULL,
	"rate_kg" numeric(12, 2) NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"shop_name" text DEFAULT 'Shree Ganesham Jewellers' NOT NULL,
	"address" text DEFAULT 'Near Rathi Ji Ki Haveli, S. Ostwal Square, Beawar' NOT NULL,
	"mobile" text DEFAULT '' NOT NULL,
	"footer" text DEFAULT 'Thank you, visit again' NOT NULL,
	"print_lang" text DEFAULT 'en' NOT NULL,
	"tag_prefix" text DEFAULT 'SG-' NOT NULL,
	"tag_seq" integer DEFAULT 1 NOT NULL,
	"bill_seq" integer DEFAULT 1 NOT NULL,
	"default_purity" numeric(5, 2) DEFAULT 92.5 NOT NULL,
	"default_labour_type" text DEFAULT 'per_gram' NOT NULL,
	"default_labour" numeric(12, 2) DEFAULT 0 NOT NULL,
	"pricing_basis" text DEFAULT 'fine' NOT NULL,
	"paper_size" text DEFAULT '58' NOT NULL,
	"label_template" text DEFAULT 'tag' NOT NULL,
	"import_duty" numeric(5, 2) DEFAULT 15 NOT NULL,
	"extra_categories" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "silver_days" (
	"day" date PRIMARY KEY NOT NULL,
	"open_kg" numeric(12, 2) NOT NULL,
	"high_kg" numeric(12, 2) NOT NULL,
	"low_kg" numeric(12, 2) NOT NULL,
	"last_kg" numeric(12, 2) NOT NULL,
	"usd_oz" numeric(10, 3) NOT NULL,
	"usd_inr" numeric(10, 4) NOT NULL,
	"source_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"role" text DEFAULT 'staff' NOT NULL,
	"pin_hash" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"failed_attempts" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp with time zone,
	"session_version" integer DEFAULT 1 NOT NULL,
	"lang" text DEFAULT 'en' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "bill_lines" ADD CONSTRAINT "bill_lines_bill_id_bills_id_fk" FOREIGN KEY ("bill_id") REFERENCES "public"."bills"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bill_lines" ADD CONSTRAINT "bill_lines_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bill_lines_bill_idx" ON "bill_lines" USING btree ("bill_id");--> statement-breakpoint
CREATE INDEX "bill_lines_type_idx" ON "bill_lines" USING btree ("type");--> statement-breakpoint
CREATE INDEX "bills_date_idx" ON "bills" USING btree ("bill_date");--> statement-breakpoint
CREATE INDEX "bills_customer_idx" ON "bills" USING btree ("customer_key");--> statement-breakpoint
CREATE INDEX "items_status_idx" ON "items" USING btree ("status");--> statement-breakpoint
CREATE INDEX "items_category_idx" ON "items" USING btree ("category");--> statement-breakpoint
CREATE INDEX "items_supplier_idx" ON "items" USING btree ("supplier");--> statement-breakpoint
CREATE INDEX "payments_customer_idx" ON "payments" USING btree ("customer_key");--> statement-breakpoint
CREATE UNIQUE INDEX "products_type_name_idx" ON "products" USING btree ("type",lower("name"));