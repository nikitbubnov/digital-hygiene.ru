ALTER TABLE access_codes ADD COLUMN progress_mode TEXT CHECK(progress_mode IN ('browser','sync'));
--> statement-breakpoint
ALTER TABLE access_codes ADD COLUMN progress_json TEXT;
--> statement-breakpoint
ALTER TABLE access_codes ADD COLUMN progress_revision INTEGER NOT NULL DEFAULT 0;
