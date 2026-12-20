// locat - spf lookups for DNS records, in TypeScript
import { readFileSync } from "node:fs";

const NAME = "locat";
const NOUN = "record";

export function splitUnits(text: string): string[] {
  return text.split("\n").map((line) => line.trim()).filter((line) => line !== "");
}

interface Rec {
  name: string;
  ttl: string | null;
  type: string;
  rdata: string;
}

function parseRec(unit: string): Rec | null {
  const t = unit.trim().split(/\s+/);
  if (t.length < 3) return null;
  let i = 1;
  let ttl: string | null = null;
  if (/^\d+$/.test(t[i])) {
    ttl = t[i];
    i++;
  }
  if ((t[i] ?? "").toUpperCase() === "IN") i++;
  if (!t[i]) return null;
  return { name: t[0].toLowerCase(), ttl, type: t[i].toUpperCase(), rdata: t.slice(i + 1).join(" ") };
}

const SPF_LIMIT = 10;

export function checkSpfLookups(unit: string, n: number, units: string[]): string | null {
  const r = parseRec(unit);
  if (!r || r.type !== "TXT") return null;
  const text = r.rdata.replace(/"/g, "");
  if (!/^v=spf1\b/i.test(text)) return null;
  const terms = text.split(/\s+/).slice(1);
  const count = terms.filter((t) => /^[+\-~?]?(include:|a\b|mx\b|ptr\b|exists:|redirect=)/i.test(t)).length;
  return count > SPF_LIMIT ? `SPF record needs ${count} DNS lookups; the limit is ${SPF_LIMIT}` : null;
}

export function checkTtlRange(unit: string, n: number, units: string[]): string | null {
  const r = parseRec(unit);
  if (!r || r.ttl === null) return null;
  const ttl = Number(r.ttl);
  return ttl < 30 || ttl > 604800 ? `TTL ${ttl} is outside 30..604800 seconds` : null;
}

export const RULES: [string, (unit: string, n: number, units: string[]) => string | null][] = [
  ["spf_lookups", checkSpfLookups],
  ["ttl_range", checkTtlRange],
];

const USAGE = "usage: locat [options] <file | ->";

function readSource(path: string): string {
  return readFileSync(path === "-" ? 0 : path, "utf8");
}

export function run(args: string[]): number {
  const paths: string[] = [];
  for (const arg of args) {
    if (arg.startsWith("-") && arg !== "-") {
      console.error(`${NAME}: unknown option ${arg}`);
      return 2;
    }
    paths.push(arg);
  }
  if (paths.length !== 1) {
    console.error(USAGE);
    return 2;
  }
  let text: string;
  try {
    text = readSource(paths[0]);
  } catch (exc) {
    console.error(`${NAME}: cannot read ${paths[0]}: ${(exc as Error).message}`);
    return 2;
  }
  const units = splitUnits(text);
  let found = 0;
  units.forEach((unit, n) => {
    for (const [, check] of RULES) {
      const message = check(unit, n, units);
      if (message) {
        found++;
        console.log(`${NAME} [note] ${NOUN} #${n + 1}: ${message}`);
      }
    }
  });
  return found ? 1 : 0;
}

if (/[\\/]index\.ts$/.test(process.argv[1] ?? "")) {
  process.exitCode = run(process.argv.slice(2));
}
