import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../content');
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const list = (d) => (fs.existsSync(path.join(root, d)) ? fs.readdirSync(path.join(root, d)).filter((f) => f.endsWith('.json')) : []);
const visualIds = new Set(fs.readFileSync(path.join(root, 'visual-ids.txt'), 'utf8').trim().split('\n').map((l) => l.split(/\s+/)[1]));
const domains = ['fundamentals', 'environment', 'best-practices', 'hardware'];
const errors = [];
const ids = new Set();
const stems = new Map();
const cardCount = Object.fromEntries(list('lessons').map((f) => read(`lessons/${f}`)).map((l) => [l.id, l.cards.length]));
const fail = (where, msg) => errors.push(`${where}: ${msg}`);
const text = (t, where) => (t?.en?.trim() && t?.th?.trim()) || fail(where, 'needs en and th');
const file = (p, where) => !p || fs.existsSync(path.join(root, 'files', p)) || fail(where, `missing files/${p}`);
const visual = (v, where) => v?.split(',').forEach((id) => visualIds.has(id) || fail(where, `unknown visual ${id}`)); // "a,b" = several pictures
const unique = (id, where) => { if (!id || ids.has(id)) fail(where, `missing or duplicate id ${id}`); ids.add(id); };

function question(q) {
  unique(q.id, 'question');
  if (!domains.includes(q.domain)) fail(q.id, `bad domain ${q.domain}`);
  if (!/^(core1|core2|daqmx)-L\d\d$/.test(q.lesson)) fail(q.id, `bad lesson ${q.lesson}`);
  if (!q.stem?.trim()) fail(q.id, 'no stem');
  if (/in (this|the) (lesson|chapter|course)|which lesson/i.test(q.stem)) fail(q.id, 'stem refers to the course, not to LabVIEW');
  if (!(q.options?.length >= 2) || q.options.some((o) => !o.text?.trim() && !o.image)) fail(q.id, 'bad options');
  if (!q.correct?.length || q.correct.some((i) => !(i >= 0 && i < q.options.length))) fail(q.id, 'bad correct');
  text(q.why, `${q.id} why`);
  if (q.card !== undefined && !(q.card >= 0 && q.card < (cardCount[q.lesson] ?? 0))) fail(q.id, `no card ${q.card} in ${q.lesson}`);
  q.image?.split(',').forEach((p) => file(p, q.id));
  file(q.after, q.id);
  visual(q.visual, q.id);
  q.options?.forEach((o) => file(o.image, q.id));
  const key = q.stem + (q.image ?? '') + JSON.stringify(q.options);
  if (stems.has(key)) fail(q.id, `duplicate of ${stems.get(key)}`);
  stems.set(key, q.id);
}

for (const f of list('lessons')) {
  const l = read(`lessons/${f}`);
  if (`${l.id}.json` !== f) fail(f, 'id must match file name');
  text(l.title, `${f} title`);
  text(l.summary, `${f} summary`);
  if (!(l.cards?.length >= 4)) fail(f, 'needs at least 4 cards');
  l.cards?.forEach((c, i) => {
    text(c.title, `${f} card ${i}`);
    text(c.body, `${f} card ${i}`);
    text(c.explain, `${f} card ${i} explain`);
    visual(c.visual, `${f} card ${i}`);
    if (c.body?.en?.length > 600) fail(f, `card ${i} body over 600 chars`);
  });
  l.traps?.forEach((t, i) => text(t, `${f} trap ${i}`));
  l.flash?.forEach((c) => { unique(c.id, f); text(c.q, c.id); text(c.a, c.id); });
  if (!(l.questions?.length >= 10)) fail(f, 'needs at least 10 questions');
  l.questions?.forEach(question);
}
for (const f of list('exams')) {
  const e = read(`exams/${f}`);
  if (`${e.id}.json` !== f) fail(f, 'id must match file name');
  if (e.kind === 'new') {
    const n = Object.fromEntries(domains.map((d) => [d, e.questions.filter((q) => q.domain === d).length]));
    if (e.questions.length !== 40 || n.fundamentals !== 20 || n.environment !== 10 || n['best-practices'] !== 6 || n.hardware !== 4)
      fail(f, `blueprint is 20/10/6/4, got ${JSON.stringify(n)}`);
    const pos = [0, 1, 2, 3].map((i) => e.questions.filter((q) => q.correct[0] === i).length);
    if (Math.max(...pos) > 14) fail(f, `answer position skew ${pos}`);
  }
  e.kind === 'classic' ? e.questions.forEach((q) => { stems.clear(); question(q); }) : e.questions.forEach(question);
}
const only = process.argv[2];
const shown = only ? errors.filter((e) => e.startsWith(only)) : errors;
console.log(shown.slice(0, 60).join('\n'));
console.log(`${list('lessons').length} lessons, ${list('exams').length} exams, ${ids.size} ids, ${shown.length} errors`);
process.exit(shown.length ? 1 : 0);
