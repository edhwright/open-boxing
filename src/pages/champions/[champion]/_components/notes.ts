// What stands out about a champion, for the introduction on their page (see summary in champion.ts), worked out from
// all of the data when the site builds: the first champion of a world title, the longest reign at a weight class, the
// most weight classes, undisputed reigns, The Ring's annual pound for pound ratings and an unusual age at the first
// world title. Server only: it reads the database.
import dayjs from "dayjs";
import { getAllReigns } from "../../../../db";
import { undisputedPeriods } from "../../../../undisputed";
import type { Org } from "./champion";

export interface Notes {
	// world titles they were the first to hold
	firsts: { org: Org; weight: string }[];
	// the most weight classes anyone has held world titles in, when they share it
	mostWeights: { count: number; joint: boolean } | null;
	// the longest reign at a weight class, when it is theirs: each title held over those dates
	longest: { weight: string; orgs: Org[]; begins: string; ends: string | null }[];
	undisputed: { weight: string; begins: string; ends: string | null }[];
	// their best place in The Ring's annual pound for pound ratings, the years they had it and their age in each
	p4p: { best: number; years: number[]; ages: number[] } | null;
	// their age at their first world title, when young (under 23) or old (34 or over)
	firstTitleAge: { age: number; youngest: boolean; oldest: boolean } | null;
}

const ageOn = (born: string, date: string) => dayjs(date).diff(born, "year");
const days = (begins: string, ends: string | null, today: string) => dayjs(ends ?? today).diff(begins, "day");
// The first reign of a title counts only for organisations whose titles in the data start with the organisation: the
// WBC (1963), IBF (1983), WBO (1988) and The Ring (1922). The WBA's start with the NBA's in the 1920s, so only its
// weight classes added after it became the WBA in 1962 count; the IBU's and NYSAC's run on from before 1911, when the
// data begins, and the WBA Super and Regular titles are splits of the WBA's
const firstCounts = (org: string, begins: string) => ["WBC", "IBF", "WBO", "RING"].includes(org) || (org === "WBA" && begins >= "1962-08-23");

type Facts = Awaited<ReturnType<typeof gather>>;
let facts: Promise<Facts> | undefined;

async function gather(today: string) {
	const reigns = await getAllReigns();
	const org = (r: (typeof reigns)[number]): Org => ({ abbreviation: r.title.org.name.abbreviation, short: r.title.org.name.short });

	// each title's first champion, unless two began on the same day
	const firsts = new Map<number, { org: Org; weight: string }[]>();
	for (const group of Map.groupBy(reigns, (r) => `${r.title.org.name.abbreviation}:${r.title.weight.class}`).values()) {
		const sorted = group.toSorted((a, b) => a.period.begins.localeCompare(b.period.begins));
		const [first, second] = sorted;
		if (!firstCounts(org(first).abbreviation, first.period.begins) || second?.period.begins === first.period.begins) continue;
		const id = first.champion.championId;
		firsts.set(id, [...(firsts.get(id) ?? []), { org: org(first), weight: first.title.weight.class }]);
	}

	// the most weight classes, and who has it
	const weights = new Map<number, Set<string>>();
	for (const r of reigns) weights.set(r.champion.championId, (weights.get(r.champion.championId) ?? new Set()).add(r.title.weight.class));
	const most = Math.max(...[...weights.values()].map((w) => w.size));
	const mostIds = [...weights].filter(([, w]) => w.size === most).map(([id]) => id);

	// each weight class's longest reign, with every title its champion held over (nearly) the same dates
	const longest = new Map<number, Notes["longest"]>();
	for (const [weight, group] of Map.groupBy(reigns, (r) => r.title.weight.class)) {
		const top = group.toSorted((a, b) => days(b.period.begins, b.period.ends, today) - days(a.period.begins, a.period.ends, today))[0];
		const length = days(top.period.begins, top.period.ends, today);
		const same = group.filter(
			(r) => r.champion.championId === top.champion.championId && r.period.begins === top.period.begins && Math.abs(days(r.period.begins, r.period.ends, today) - length) <= 7,
		);
		const id = top.champion.championId;
		longest.set(id, [...(longest.get(id) ?? []), { weight, orgs: same.map(org), begins: top.period.begins, ends: top.period.ends }]);
	}

	// each champion's age at their first world title, and the youngest and oldest
	const firstTitle = new Map<number, { age: number; born: string }>();
	for (const r of reigns.toSorted((a, b) => a.period.begins.localeCompare(b.period.begins)))
		if (!firstTitle.has(r.champion.championId)) firstTitle.set(r.champion.championId, { age: dayjs(r.period.begins).diff(r.champion.born, "day"), born: r.champion.born });
	const byAge = [...firstTitle].toSorted(([, a], [, b]) => a.age - b.age);
	// a birth date of 1st January may only stand for the year, too rough to name the youngest or oldest
	const exact = (entry: (typeof byAge)[number] | undefined) => (entry && !entry[1].born.endsWith("-01-01") ? entry[0] : null);

	return { firsts, mostIds, most, longest, firstTitle, youngest: exact(byAge[0]), oldest: exact(byAge.at(-1)) };
}

export async function championNotes(championId: number, born: string, rankings: { date: string; weightClass: string; position: number }[], today: string): Promise<Notes> {
	facts ??= gather(today);
	const f = await facts;

	const p4p = rankings.filter((r) => r.weightClass === "Pound for Pound");
	const best = p4p.length ? Math.min(...p4p.map((r) => r.position)) : 0;
	const bestYears = p4p.filter((r) => r.position === best).map((r) => r.date).sort();

	const first = f.firstTitle.get(championId);
	const firstAge = first ? ageOn(born, dayjs(born).add(first.age, "day").format("YYYY-MM-DD")) : null;

	return {
		firsts: f.firsts.get(championId) ?? [],
		mostWeights: f.mostIds.includes(championId) && f.most >= 3 ? { count: f.most, joint: f.mostIds.length > 1 } : null,
		longest: f.longest.get(championId) ?? [],
		undisputed: undisputedPeriods(championId).map((p) => ({ weight: p.weightClass, begins: p.begins, ends: p.ends })),
		p4p: best ? { best, years: bestYears.map((d) => dayjs(d).year()), ages: bestYears.map((d) => ageOn(born, d)) } : null,
		firstTitleAge:
			firstAge !== null && (firstAge < 23 || firstAge >= 34) ? { age: firstAge, youngest: f.youngest === championId, oldest: f.oldest === championId } : null,
	};
}
