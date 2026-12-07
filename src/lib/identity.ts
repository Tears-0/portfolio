/**
 * Who you are in a few short facts: Now, Next, Focus and Based. The static page shows them,
 * and v2's Act I cards until R3 replaces that act. Pure, so it is tested without Astro.
 */
export interface Fact {
  label: string;
  value: string;
}

export interface IdentityInput {
  /** Your current role (the experience record without an end date). */
  role?: { role: string; organisation: string };
  /** Act II's Next window. */
  next?: { title: string; lines: readonly string[] };
  /** Act II's Focus window. */
  focus?: { title: string };
  /** "Johor, Malaysia (UTC+8)". */
  location: string;
}

/** "Johor, Malaysia (UTC+8)" → "Johor, Malaysia · UTC+8". */
export const basedFact = (location: string): string =>
  location.replace(/\s*\(([^)]+)\)\s*$/, ' · $1').trim();

const lowerFirst = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);

export function identityFacts({ role, next, focus, location }: IdentityInput): Fact[] {
  const facts: Fact[] = [];
  if (role) facts.push({ label: 'Now', value: `${role.role}, ${role.organisation}` });
  if (next) {
    const when = next.lines[0];
    facts.push({ label: 'Next', value: when ? `${next.title}, ${lowerFirst(when)}` : next.title });
  }
  if (focus) facts.push({ label: 'Focus', value: focus.title });
  facts.push({ label: 'Based', value: basedFact(location) });
  return facts;
}
