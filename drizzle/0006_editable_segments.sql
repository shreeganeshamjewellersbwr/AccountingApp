CREATE TABLE "segments" (
	"id" text PRIMARY KEY NOT NULL,
	"name_en" text NOT NULL,
	"name_hi" text DEFAULT '' NOT NULL,
	"price" text DEFAULT 'weight' NOT NULL,
	"tag_prefix" text DEFAULT '' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "purity_options" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
INSERT INTO "segments" ("id", "name_en", "name_hi", "price", "tag_prefix", "sort") VALUES
  ('925', '92.5', '92.5', 'weight', 'S-', 1),
  ('mrp', 'MRP Jewellery', 'MRP ज्वेलरी', 'mrp', 'M-', 2),
  ('gifting', 'Gifting', 'गिफ्टिंग', 'mrp', 'G-', 3),
  ('jhewar', 'Zewar', 'ज़ेवर', 'weight', 'J-', 4),
  ('murti', '999 Murti', '999 मूर्ति', 'either', 'MT-', 5),
  ('bartan', 'Bartan', 'बर्तन', 'weight', 'B-', 6),
  ('gold', 'Gold Foil', 'गोल्ड फ़ॉइल', 'mrp', 'GF-', 7),
  ('coin', 'Silver Coin', 'चाँदी सिक्का', 'weight', 'C-', 8),
  ('repair', 'Repairing / Other', 'रिपेयरिंग / अन्य', 'amount', 'R-', 9)
ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
UPDATE "settings" SET "purity_options" = '[{"value":92.5,"label":"92.5"},{"value":99.9,"label":"999"},{"value":65,"label":"60–70"},{"value":75,"label":"70–80"},{"value":85,"label":"80–90"},{"value":95,"label":"90–100"}]'::jsonb
  WHERE "purity_options" = '[]'::jsonb;
