// A champion page's data: the summary, and the reigns and bouts the chart and timeline draw.
// The chart and timeline run in the browser too, so this imports nothing that reads the database.
import dayjs from "dayjs";
import type { Bout, Boxer, Champion, EndReason, Reign } from "../../../../types";
import { pageReference, type PageReference } from "../../../../references";
import type { Notes } from "./notes";

const isChampion = (boxer: Boxer): boxer is Champion => (boxer as Champion).championId !== undefined;

export interface Org {
	abbreviation: string;
	short: string;
}

export interface ChampionReign {
	org: Org;
	// the title's weight class
	weight: string;
	begins: string;
	ends: string | null;
	// why it ended away from the ring, where known
	endReason: EndReason | null;
	// news reports of its beginning or end
	references: PageReference[];
}

export type Result = "won" | "lost" | "draw" | "nc" | "scheduled";

// a run of text: a champion's name is bold, and links to their page unless it is the page's own champion
export interface Part {
	text: string;
	href?: string;
	bold?: boolean;
}

export interface ChampionBout {
	date: string;
	opponent: string;
	result: Result;
	method: string | null;
	rounds: string;
	// the bout's weight class, which can differ from its titles' (see titles)
	weight: string;
	titles: { org: Org; weight: string }[];
	// e.g. "Jack Dempsey beats Jess Willard via corner retirement 3/12"
	text: string;
	// the same, as runs of text for the timeline
	parts: Part[];
	// the titles to highlight in gold, if it is for an undisputed title (set on the server, from src/undisputed.ts)
	gold: string[];
	// news reports of the bout
	references: PageReference[];
}

export const orgOrder = ["IBU", "NYSAC", "WBA", "WBAR", "WBAS", "WBC", "IBF", "WBO", "RING"];
// heaviest first, as in utils' weightClasses
export const weightOrder = [
	"Heavyweight",
	"Bridgerweight",
	"Cruiserweight",
	"Light Heavyweight",
	"Super Middleweight",
	"Middleweight",
	"Super Welterweight",
	"Welterweight",
	"Super Lightweight",
	"Lightweight",
	"Super Featherweight",
	"Featherweight",
	"Super Bantamweight",
	"Bantamweight",
	"Super Flyweight",
	"Flyweight",
	"Light Flyweight",
	"Minimumweight",
];

const methods: Record<string, string> = {
	KO: "knockout",
	TKO: "technical knockout",
	RTD: "corner retirement",
	UD: "unanimous decision",
	SD: "split decision",
	MD: "majority decision",
	DQ: "disqualification",
	TD: "technical decision",
	PTS: "points decision",
	NWS: "newspaper decision",
};

const orgOf = (title: Reign["title"]): Org => ({ abbreviation: title.org.name.abbreviation, short: title.org.name.short });
const fullName = (champion: Champion) => `${champion.name.first} ${champion.name.last}`;

export function championReigns(reigns: Reign[]): ChampionReign[] {
	return reigns.map((r) => ({ org: orgOf(r.title), weight: r.title.weight.class, begins: r.period.begins, ends: r.period.ends, endReason: r.period.endReason, references: r.references.map(pageReference) }));
}

export function championBouts(champion: Champion, bouts: Bout[]): ChampionBout[] {
	const name = fullName(champion);
	return bouts.map((b) => {
		const isA = isChampion(b.boxers.boxerA) && b.boxers.boxerA.championId === champion.championId;
		const other = isA ? b.boxers.boxerB : b.boxers.boxerA;
		const opponent = isChampion(other) ? fullName(other) : other.name;
		const winner = b.result.winner;
		const result: Result =
			b.status === "SCHEDULED"
				? "scheduled"
				: winner === "DRAW"
					? "draw"
					: winner === "NO CONTEST"
						? "nc"
						: (winner === "BOXER A") === isA
							? "won"
							: "lost";
		const method = b.result.methodOfVictory;
		const rounds = b.result.totalRounds ? `${b.result.totalRounds}/${b.scheduledRounds}` : "";
		const how = [method && method !== "NC" ? `via ${methods[method] ?? method}` : null, rounds].filter(Boolean).join(" ");
		const text =
			result === "won"
				? `${name} beats ${opponent} ${how}`
				: result === "lost"
					? `${opponent} beats ${name} ${how}`
					: result === "draw"
						? `${name} and ${opponent} draw ${how}`
						: result === "nc"
							? `${name} v ${opponent}: no contest ${rounds}`
							: `${name} v ${opponent}`;
		const self: Part = { text: name, bold: true };
		const them: Part = isChampion(other) ? { text: opponent, href: `/champions/${other.championId}/`, bold: true } : { text: opponent };
		const parts: Part[] =
			result === "won"
				? [self, { text: " beats " }, them, { text: ` ${how}` }]
				: result === "lost"
					? [them, { text: " beats " }, self, { text: ` ${how}` }]
					: result === "draw"
						? [self, { text: " and " }, them, { text: ` draw ${how}` }]
						: result === "nc"
							? [self, { text: " v " }, them, { text: `: no contest ${rounds}` }]
							: [self, { text: " v " }, them];
		return {
			date: b.date,
			opponent,
			result,
			method,
			rounds,
			weight: b.weight.class,
			titles: b.titles.map((t) => ({ org: orgOf(t), weight: t.weight.class })),
			text: text.trim(),
			// only the last run's trailing space goes (from an empty "via …"); the spaces between runs stay
			parts: parts.map((p, i) => (i === parts.length - 1 ? { ...p, text: p.text.trimEnd() } : p)).filter((p) => p.text),
			gold: [],
			references: b.references.map(pageReference),
		};
	});
}

// "A, B, C and D"
export const listJoin = (names: string[]) => (names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const byWeightThenOrg = (a: ChampionReign, b: ChampionReign) =>
	weightOrder.indexOf(a.weight) - weightOrder.indexOf(b.weight) || orgOrder.indexOf(a.org.abbreviation) - orgOrder.indexOf(b.org.abbreviation);

// The introduction under a champion's name: what they hold now or held, then what stands out about them (see
// notes.ts), e.g. "Naoya Inoue is the undisputed super bantamweight world champion. Inoue has held world titles in 4
// weight classes since 2012. Inoue was also the undisputed bantamweight world champion from 2022 to 2023. …" The
// short name, not a pronoun, starts each sentence after the first. As parts, so the page can show each world title as
// a highlighted link to its page; `org` is set on a world title's part
export interface SummaryPart {
	text: string;
	org?: string;
	href?: string;
}
const slug = (s: string) => s.replaceAll(" ", "-").toLowerCase();
// WBA Super is on the WBA's page
const titlePage = (org: string, weight: string) => `/${slug(weight)}/${slug(org === "WBAS" ? "WBA" : org)}/`;
const join = <T>(items: T[][], last = " and "): T[] => items.flatMap((x, i) => (i === 0 ? x : [{ text: i === items.length - 1 ? last : ", " } as T, ...x]));
const orgLink = (org: Org, weight: string): SummaryPart => ({ text: org.short, org: org.abbreviation, href: titlePage(org.abbreviation, weight) });
// "the WBC and The Ring super featherweight world titles", without doubling "the" before The Ring; `the` false for
// "reign as WBC heavyweight world champion"
const named = (titles: { org: Org; weight: string }[], noun: "title" | "champion", the = true): SummaryPart[] => [
	...(the && !titles[0].org.short.startsWith("The ") ? [{ text: "the " }] : []),
	...join(titles.map((t) => [orgLink(t.org, t.weight)])),
	{ text: ` ${titles[0].weight.toLowerCase()} world ${noun === "title" && titles.length > 1 ? "titles" : noun}` },
];
// "in 2022", "from 2022 to 2023", "since 2022"
const span = (begins: string, ends: string | null, since = "since") => {
	const [a, b] = [dayjs(begins).year(), ends && dayjs(ends).year()];
	return b === null ? `${since} ${a}` : a === b ? `in ${a}` : `from ${a} to ${b}`;
};

export function summary(champion: Champion, reigns: ChampionReign[], bouts: ChampionBout[], notes: Notes): SummaryPart[] {
	const short = champion.name.short;
	const parts: SummaryPart[] = [];
	const sentence = (...p: SummaryPart[]) => parts.push(...(parts.length ? [{ text: " " }] : []), ...p);
	const titles = [...new Map([...reigns].sort(byWeightThenOrg).map((r) => [`${r.org.abbreviation}:${r.weight}`, r])).values()];
	const groups = Map.groupBy(titles, (r) => r.weight);
	const current = reigns.filter((r) => r.ends === null).sort(byWeightThenOrg);
	const undisputedNow = new Set(notes.undisputed.filter((u) => u.ends === null).map((u) => u.weight));
	const first = dayjs(reigns.map((r) => r.begins).sort()[0]).year();

	// what they hold now: "Dmitry Bivol is the current WBA Super, IBF, WBO and The Ring light heavyweight world
	// champion", or "The Ring's current" when it is the only title
	if (current.length) {
		const now = [...Map.groupBy(current, (r) => r.weight)].map(([weight, rs]): SummaryPart[] =>
			undisputedNow.has(weight)
				? [{ text: `the current undisputed ${weight.toLowerCase()} world champion` }]
				: rs.length === 1 && rs[0].org.abbreviation === "RING"
					? [orgLink(rs[0].org, weight), { text: `'s current ${weight.toLowerCase()} world champion` }]
					: [{ text: "the current " }, ...named(rs, "champion", false)],
		);
		sentence({ text: `${fullName(champion)} is ` }, ...join(now), { text: "." });
	}

	// what they have held: up to three weight classes are named in full; more read as a count. A champion who still
	// holds every title they have won gets only the year they won the first
	const allCurrent = current.length === reigns.length;
	const last = dayjs(reigns.map((r) => r.ends ?? "").sort().at(-1)).year();
	const when = current.length ? `since ${first}` : first === last ? `in ${first}` : `between ${first} and ${last}`;
	const weights = [...groups.keys()];
	const held: SummaryPart[] =
		weights.length <= 3
			? join([...groups.values()].map((rs) => named(rs, "title")))
			: [
					{
						// the most weight classes of anyone, if theirs
						text: `${plural(titles.length, "world title")} across ${weights.length} weight classes${notes.mostWeights ? (notes.mostWeights.joint ? ", the joint most of any boxer," : ", more than any other boxer,") : ","} from ${weights.at(-1)!.toLowerCase()} to ${weights[0].toLowerCase()},`,
					},
				];
	// a current champion's career by weight class, lightest first: "Since 2014 Inoue has held world titles at light
	// flyweight, super flyweight, bantamweight and super bantamweight"
	const atWeights = listJoin(weights.toReversed().map((w) => w.toLowerCase()));
	const most = notes.mostWeights ? `${weights.length} weight classes, ${notes.mostWeights.joint ? "the joint most of any boxer" : "more than any other boxer"}: ` : "";
	if (!current.length) sentence({ text: `${fullName(champion)} held ` }, ...held, { text: ` ${when}.` });
	else if (allCurrent) sentence({ text: `${short} has held ${titles.length === 1 ? "the title" : "these titles"} since ${first}.` });
	else sentence({ text: `Since ${first} ${short} has held world titles at ${most}${atWeights}.` });

	// undisputed, apart from where the first sentence says so: "Inoue was also the undisputed bantamweight world
	// champion from 2022 to 2023"
	const before = [...Map.groupBy(notes.undisputed.filter((u) => !undisputedNow.has(u.weight)), (u) => u.weight)].map(([weight, us]) => ({
		weight,
		when: span(us[0].begins, us.at(-1)!.ends),
	}));
	const also = undisputedNow.size ? "also " : "";
	if (before.length === 1) sentence({ text: `${short} was ${also}the undisputed ${before[0].weight.toLowerCase()} world champion ${before[0].when}.` });
	else if (before.length > 1) sentence({ text: `${short} was ${also}undisputed world champion at ${listJoin(before.map((b) => `${b.weight.toLowerCase()} (${b.when.replace(/^(from|in) /, "").replace(" to ", "–")})`))}.` });

	// the longest reign at a weight class: "Joe Louis's reign as NYSAC, WBA and The Ring heavyweight world champion,
	// from 1937 to 1949, is the longest at heavyweight"
	for (const l of notes.longest)
		sentence(
			{ text: `${short}'s reign as ` },
			...named(l.orgs.toSorted((a, b) => orgOrder.indexOf(a.abbreviation) - orgOrder.indexOf(b.abbreviation)).map((org) => ({ org, weight: l.weight })), "champion", false),
			{ text: `, ${span(l.begins, l.ends)}, ${l.ends === null ? "is" : "was"} the longest of any world champion at ${l.weight.toLowerCase()}.` },
		);

	// the first champion of a world title: "Liston was the first WBC heavyweight world champion", and "The Ring's
	// first" rather than "the first The Ring"
	if (notes.firsts.length) {
		const ring = notes.firsts.filter((t) => t.org.abbreviation === "RING");
		const others = [...Map.groupBy(notes.firsts.filter((t) => t.org.abbreviation !== "RING"), (t) => t.weight).values()];
		const phrases: SummaryPart[][] = [
			...others.map((ts) => [{ text: "the first " }, ...named(ts, "champion", false)]),
			...ring.map((t) => [orgLink(t.org, t.weight), { text: `'s first ${t.weight.toLowerCase()} world champion` }]),
		];
		sentence({ text: `${short} was ` }, ...join(phrases), { text: "." });
	}

	// The Ring's annual pound for pound ratings
	const p4p = notes.p4p;
	if (p4p) {
		const ratings = "The Ring's annual pound for pound ratings";
		// "in 2022", "in 2022 and 2024", "from 2022 to 2025" when the years run on, else "in 5 years, first in 2005"
		const ys = p4p.years;
		const run = ys.length > 2 && ys.at(-1)! - ys[0] === ys.length - 1;
		const years = run ? `from ${ys[0]} to ${ys.at(-1)}` : ys.length <= 3 ? `in ${listJoin(ys.map(String))}` : `in ${ys.length} years between ${ys[0]} and ${ys.at(-1)}`;
		// "aged 28", or "aged 30 to 33" over the years
		const [youngest, oldest] = [Math.min(...p4p.ages), Math.max(...p4p.ages)];
		const aged = youngest === oldest ? `aged ${youngest}` : `aged ${youngest} to ${oldest}`;
		if (p4p.best === 1) sentence({ text: `${short} was No. 1 in ${ratings} ${years}, ${aged}.` });
		else sentence({ text: `${short}'s highest place in ${ratings} was No. ${p4p.best}, ${years}.` });
	}

	// an unusually young or old first world title, and how: "Inoue first became a world champion aged 20, after winning
	// the WBC light flyweight world title by beating Adrian Hernandez"
	const age = notes.firstTitleAge;
	if (age) {
		const begins = reigns.map((r) => r.begins).sort()[0];
		const won = [...new Map(reigns.filter((r) => r.begins === begins).sort(byWeightThenOrg).map((r) => [`${r.org.abbreviation}:${r.weight}`, r])).values()];
		const bout = bouts.find((b) => b.date === begins && b.result === "won");
		sentence(
			{ text: `${short} first became a world champion aged ${age.age}${age.youngest ? ", younger than any other world champion," : age.oldest ? ", older than any other world champion," : ""} ` },
			...(bout ? [{ text: "after winning " }, ...named(won, "title"), { text: ` by beating ${bout.opponent}.` }] : [{ text: "with " }, ...named(won, "title"), { text: "." }]),
		);
	}

	return parts;
}

// the summary figures: world title bouts, record, world titles held, longest reign
export function figures(reigns: ChampionReign[], bouts: ChampionBout[], today: string) {
	const finished = bouts.filter((b) => b.result !== "scheduled");
	const count = (r: Result) => finished.filter((b) => b.result === r).length;
	const draws = count("draw");
	const titles = new Set(reigns.map((r) => `${r.org.abbreviation}:${r.weight}`));
	const stats = [
		{ value: String(finished.length), label: "World title bouts" },
		{ value: `${count("won")}–${count("lost")}${draws ? `–${draws}` : ""}`, label: `Record in world title bouts (won–lost${draws ? "–drawn)" : ")"}` },
		{ value: String(titles.size), label: "World titles held" },
	];
	// the longest unbroken stretch holding any world title, as the weight class pages count their longest reigns: titles
	// held at the same time, or one taking over from another within a day, are one stretch, at any weight
	type Stretch = { begins: string; to: string; ongoing: boolean };
	const stretches: Stretch[] = [];
	for (const r of [...reigns].sort((a, b) => a.begins.localeCompare(b.begins))) {
		const to = r.ends ?? today;
		const last = stretches.at(-1);
		if (last && dayjs(r.begins).diff(last.to, "day") <= 1) {
			if (to > last.to) last.to = to;
			last.ongoing ||= !r.ends;
		} else stretches.push({ begins: r.begins, to, ongoing: !r.ends });
	}
	const longest = stretches.sort((a, b) => dayjs(b.to).diff(b.begins, "day") - dayjs(a.to).diff(a.begins, "day"))[0];
	if (longest) {
		const months = dayjs(longest.to).diff(longest.begins, "month");
		const value = months < 1 ? plural(dayjs(longest.to).diff(longest.begins, "day"), "day") : [months >= 12 && plural(Math.floor(months / 12), "year"), months % 12 && plural(months % 12, "month")].filter(Boolean).join(", ");
		const [from, to] = [dayjs(longest.begins).year(), longest.ongoing ? "present" : dayjs(longest.to).year()];
		const years = from === to ? String(from) : `${from}–${to}`;
		stats.push({ value, label: `Longest unbroken spell as world champion (${years})` });
	}
	return stats;
}
