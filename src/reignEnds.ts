// What a reign ending away from the ring says after the champion's name, by its reason (reigns.csv's end_reason).
// `title` names the world title, or titles, e.g. "the WBO middleweight world title" or "… world champion". Without a
// reason, a champion who also boxed that day for another title gave this one up for it, so vacates it; otherwise the
// reign just ends. Text that starts with "’s" follows the name with no space
import type { EndReason } from "./types";

export function reignEndText(reason: EndReason | null, count: number, title: (noun: "title" | "titles" | "champion") => string, boxedThatDay: boolean) {
	const titles = title(count === 1 ? "title" : "titles");
	const champion = title("champion");
	switch (reason ?? (boxedThatDay ? "vacated" : null)) {
		case "vacated":
			return `vacates ${titles}`;
		case "stripped":
			return `is stripped of ${titles}`;
		case "retired":
			return `retires as ${champion}`;
		case "died":
			return `dies as ${champion}`;
		case "recess":
			return `is named ${champion} in recess`;
		case "elevated":
			return `is elevated from ${titles}`;
		case "discontinued":
			return `’s reign as ${champion} ends as the title is discontinued`;
		default:
			return `’s reign as ${champion} ends`;
	}
}
