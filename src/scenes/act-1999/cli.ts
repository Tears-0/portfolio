/**
 * The 1999 console's commands. Every answer comes from the content data, never from
 * hand-typed strings: `run cartridge_02.exe` prints that project's title, stack, status and
 * highlight. Pure functions, so they are tested without a browser.
 */
export interface CliProject {
  cartridge: string; // "cartridge_02.exe"
  label: string; // "QUANT BENCH"
  slug: string;
  title: string;
  summary: string;
  stack: string[];
  status: string;
  highlight?: { value: string; label: string; source: string };
  facts: string[];
  /** The project's stages in order, where its architecture is drawn (its window's ARCH tab). */
  architecture?: { title: string; stages: { label: string; detail?: string }[] };
}

export interface CliData {
  name: string;
  headline: string;
  projects: CliProject[];
  benchmark: {
    format: string;
    klDivergence: number;
    tokensPerSecond: number;
    vramGb: number;
    powerW: number;
    source: string;
  }[];
}

export interface CliResult {
  lines: string[];
  clear?: boolean;
  /** Where the answer takes the visitor next: `mail` opens the mail window. */
  goTo?: 'contact';
}

const two = (n: number) => String(n).padStart(2, '0');

/** Cartridge numbers whose architecture is drawn. */
const drawn = (data: CliData): number[] =>
  data.projects.flatMap((p, i) => (p.architecture ? [i + 1] : []));

/** The chips under the console, for people who will not type. Each one has a real answer. */
export function suggestions(data: CliData): string[] {
  const arch = drawn(data)[0];
  return [
    'ls projects',
    'run cartridge_02.exe',
    'stats quantization',
    ...(arch ? [`arch ${two(arch)}`] : []),
    'mail',
    'help',
  ];
}

const help = (data: CliData): string[] => [
  'commands:',
  '  ls projects            list the cartridges in the rack',
  `  run cartridge_0N.exe   load a project (N = 1 to ${data.projects.length})`,
  '  arch 0N                how a project fits together, stage by stage',
  '  stats quantization     the benchmark results',
  '  mail                   write to me',
  '  whoami                 who built this deck',
  '  clear                  clear the screen',
];

function findProject(target: string, projects: readonly CliProject[]): CliProject | undefined {
  const t = target.replace(/^\.\//, '');
  const n = Number(t.match(/^(?:cartridge_)?0?(\d+)(?:\.exe)?$/)?.[1]);
  if (Number.isInteger(n) && n >= 1) return projects[n - 1];
  return projects.find((p) => p.slug === t);
}

function describe(p: CliProject): string[] {
  return [
    `loading ${p.cartridge} ...`,
    p.title,
    `  stack   ${p.stack.join(' · ')}`,
    `  status  ${p.status}`,
    ...(p.highlight
      ? [
          `  best    ${p.highlight.value} ${p.highlight.label}`,
          `          source: ${p.highlight.source}`,
        ]
      : []),
    ...p.facts.map((f) => `  · ${f}`),
  ];
}

/** A flowchart in text: numbered stages with an arrow between each. */
function arch(target: string, data: CliData): string[] {
  const available = drawn(data).map((n) => `arch ${two(n)}`);
  const hint = available.length ? `try ${available.join(', ')}` : 'none is drawn yet';
  if (!target) return [`arch: which cartridge? (${hint})`];
  const project = findProject(target, data.projects);
  if (!project) return [`arch: no cartridge "${target}" (try ls projects)`];
  if (!project.architecture) return [`arch: ${project.cartridge} has no drawing (${hint})`];
  const { title, stages } = project.architecture;
  return [
    title,
    ...stages.flatMap(({ label, detail }, i) => [
      ...(i > 0 ? ['  v'] : []),
      `[${two(i + 1)}] ${label}${detail ? `: ${detail}` : ''}`,
    ]),
  ];
}

/** An answer as a screen reader should hear it: without the flowchart's drawn arrows. */
export const spoken = (lines: readonly string[]): string =>
  lines.filter((line) => line.trim() !== 'v').join('\n');

function stats(data: CliData): string[] {
  if (data.benchmark.length === 0) {
    return ['stats quantization: results pending (src/data/benchmark.csv has no rows yet)'];
  }
  const pad = (s: string, n: number) => s.padEnd(n);
  return [
    `${pad('format', 10)}${pad('KL vs FP16', 12)}${pad('tok/s', 8)}${pad('VRAM GB', 9)}power W`,
    ...data.benchmark.map(
      (r) =>
        `${pad(r.format, 10)}${pad(String(r.klDivergence), 12)}${pad(String(r.tokensPerSecond), 8)}${pad(String(r.vramGb), 9)}${r.powerW}`,
    ),
    `source: ${[...new Set(data.benchmark.map((r) => r.source))].join('; ')}`,
  ];
}

export function runCommand(input: string, data: CliData): CliResult {
  const command = input.trim().replace(/\s+/g, ' ').toLowerCase();
  if (command === '') return { lines: [] };
  if (command === 'help' || command === '?') return { lines: help(data) };
  if (command === 'clear' || command === 'cls') return { lines: [], clear: true };
  if (command === 'whoami') return { lines: [`${data.name}`, data.headline] };
  if (command === 'ls' || command === 'ls projects' || command === 'dir') {
    return {
      lines: data.projects.map((p) => `${p.cartridge.padEnd(18)}${p.title}`),
    };
  }
  if (command === 'stats quantization' || command === 'stats') return { lines: stats(data) };
  if (command === 'mail' || command === 'run mail.exe')
    return { lines: ['opening the mail window ...'], goTo: 'contact' };
  const plan = command.match(/^arch(?: (.+))?$/);
  if (plan) return { lines: arch(plan[1] ?? '', data) };
  const run = command.match(/^(?:run|load|\.\/)\s*(.+)$/);
  if (run) {
    const project = findProject(run[1]!.trim(), data.projects);
    return project
      ? { lines: describe(project) }
      : { lines: [`run: no cartridge "${run[1]}" (try ls projects)`] };
  }
  return { lines: [`command not found: ${command.split(' ')[0]} (type help)`] };
}
