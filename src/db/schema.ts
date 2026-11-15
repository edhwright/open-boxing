import { sqliteTable, integer, real, text } from "drizzle-orm/sqlite-core";
import { WEIGHT_CLASSES } from "./types";

// dates are stored as "YYYY-MM-DD" text, so they sort correctly and don't shift with time zones

export const Champion = sqliteTable("Champion", {
	champion_id: integer().primaryKey(),
	first_name: text().notNull(),
	last_name: text().notNull(),
	short_name: text().notNull(),
	born: text().notNull(),
});

export const Location = sqliteTable("Location", {
	location_id: integer().primaryKey(),
	latest_venue_name: text().notNull(),
	locality: text().notNull(),
	country: text().notNull(),
	latitude: real().notNull(),
	longitude: real().notNull(),
});

export const Title = sqliteTable("Title", {
	title_id: integer().primaryKey(),
	org_full_name: text().notNull(),
	org_short_name: text().notNull(),
	org_abbreviation: text().notNull(),
	active: integer({ mode: "boolean" }).notNull(),
	weight_class: text({ enum: WEIGHT_CLASSES }).notNull(),
	latest_weight_lb: text().notNull(),
});

export const Bout = sqliteTable("Bout", {
	bout_id: integer().primaryKey(),
	date: text().notNull(),
	boxer_a_id: integer().references(() => Champion.champion_id),
	boxer_a_name: text().notNull(),
	boxer_b_id: integer().references(() => Champion.champion_id),
	boxer_b_name: text().notNull(),
	status: text({ enum: ["SCHEDULED", "FINISHED"] }).notNull(),
	winner: text({ enum: ["BOXER A", "BOXER B", "DRAW", "NO CONTEST"] }),
	method_of_victory: text(),
	total_rounds: integer(),
	scheduled_rounds: integer().notNull(),
	weight_class: text({ enum: WEIGHT_CLASSES }).notNull(),
	weight_lb: text().notNull(),
	location_id: integer().references(() => Location.location_id),
	location_venue: text(),
});

export const BoutTitle = sqliteTable("BoutTitle", {
	bout_id: integer()
		.notNull()
		.references(() => Bout.bout_id),
	title_id: integer()
		.notNull()
		.references(() => Title.title_id),
	// the title's weight limit at the time of the bout, e.g. "175+" in "NYSAC-Heavyweight-175+"
	weight_lb: text().notNull(),
	// order the titles are listed in bouts.csv
	position: integer().notNull(),
});

export const Reign = sqliteTable("Reign", {
	reign_id: integer().primaryKey(),
	begins: text().notNull(),
	ends: text(),
	// why it ended away from the ring, e.g. "stripped"; null where it ended in a bout, or the reason isn't known
	end_reason: text(),
	champion_id: integer()
		.notNull()
		.references(() => Champion.champion_id),
	name: text().notNull(),
	is_current_champion: integer({ mode: "boolean" }).notNull(),
	title_id: integer()
		.notNull()
		.references(() => Title.title_id),
	// the title's weight limit during the reign, e.g. "175+" in "NYSAC-Heavyweight-175+"
	weight_lb: text().notNull(),
});

// independent rankings (TBRB monthly, The Ring yearly): one row per ranked boxer per ranking
export const Ranking = sqliteTable("Ranking", {
	ranking_id: integer().primaryKey(),
	source: text({ enum: ["TBRB", "The Ring"] }).notNull(),
	date: text().notNull(),
	// a weight class, or "Pound for Pound"
	weight_class: text().notNull(),
	// 0 is the source's own champion, then 1 to 10 (more in The Ring's early years)
	position: integer().notNull(),
	name: text().notNull(),
	champion_id: integer().references(() => Champion.champion_id),
});

export const Reference = sqliteTable("Reference", {
	reference_id: integer().primaryKey(),
	headline: text().notNull(),
	author: text(),
	publication: text().notNull(),
	publication_date: text().notNull(),
	bout_id: integer().references(() => Bout.bout_id),
	reign_id: integer().references(() => Reign.reign_id),
	// the main reference: the one that confirms the bout or the reign's beginning or end
	main: integer({ mode: "boolean" }).notNull(),
	event_date: text().notNull(),
	link_text: text().notNull(),
	link: text().notNull(),
});
