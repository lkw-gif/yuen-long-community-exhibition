CREATE TABLE visitors (room TEXT NOT NULL, id TEXT NOT NULL, seen INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY(room,id));
--> statement-breakpoint
CREATE INDEX visitors_seen ON visitors(seen);
