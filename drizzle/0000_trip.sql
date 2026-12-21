CREATE TABLE trip (id INTEGER PRIMARY KEY, revision INTEGER NOT NULL, data TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE settings (id TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE devices (endpoint TEXT PRIMARY KEY NOT NULL, member TEXT NOT NULL);
