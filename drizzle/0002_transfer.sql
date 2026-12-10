ALTER TABLE access_codes ADD COLUMN transfer_hash TEXT;
--> statement-breakpoint
ALTER TABLE access_codes ADD COLUMN transfer_until INTEGER;
--> statement-breakpoint
ALTER TABLE access_codes ADD COLUMN transfer_label TEXT;
--> statement-breakpoint
ALTER TABLE access_codes ADD COLUMN transfer_approved INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE access_codes ADD COLUMN support_until INTEGER;
--> statement-breakpoint
CREATE UNIQUE INDEX access_transfer_hash ON access_codes(transfer_hash) WHERE transfer_hash IS NOT NULL;
