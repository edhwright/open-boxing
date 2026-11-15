// A published source for a bout or a world title change, as the pages show it: a news report, linked (often to an
// archived copy). Used by the weight class, world title and champion timelines; imports nothing that reads the database.
import dayjs from "dayjs";
import type { Reference } from "./types";

export interface PageReference {
	headline: string;
	author: string | null;
	publication: string;
	date: string;
	// the date of what it reports, e.g. the day a world title was vacated
	eventDate: string;
	url: string;
	// the one that confirms the bout or the change of title; the others add context
	main: boolean;
}

export const pageReference = (r: Reference): PageReference => ({
	headline: r.title,
	author: r.author,
	publication: r.publication,
	date: r.publicationDate,
	eventDate: r.eventDate,
	url: r.link.url,
	main: r.main,
});

// whether a reign's source goes with its beginning or its end: whichever its date is nearer (a source can date it a
// few days apart)
export const nearerEnd = (ref: Pick<PageReference, "eventDate">, begins: string, ends: string | null) =>
	!ends || Math.abs(dayjs(ref.eventDate).diff(begins, "day")) <= Math.abs(dayjs(ref.eventDate).diff(ends, "day")) ? "begins" : "ends";

// a source's publication date, e.g. 7th Nov 2026
const ordinal = (n: number) => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
export const referenceDate = (iso: string) => `${ordinal(dayjs(iso).date())} ${dayjs(iso).format("MMM YYYY")}`;

// an event's main reference first, then the others (announcements, previews, disputes) in date order
export const splitReferences = (refs: PageReference[]) => ({
	main: refs.filter((r) => r.main),
	others: refs.filter((r) => !r.main).sort((a, b) => (a.date || a.eventDate).localeCompare(b.date || b.eventDate)),
});
