-- the two-sided tag (front: barcode, logo, party, PR · back: item, purity, labour, net) becomes the shop's label
UPDATE "settings" SET "label_template" = 'tag2' WHERE "label_template" = 'tag';
