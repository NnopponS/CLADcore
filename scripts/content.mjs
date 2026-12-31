import fs from 'node:fs';
import path from 'node:path';

export const root = path.resolve(import.meta.dirname, '..');
export const dir = path.join(root, 'content');
const json = (p) => JSON.parse(fs.readFileSync(path.join(dir, p), 'utf8'));
const all = (d) => (fs.existsSync(path.join(dir, d)) ? fs.readdirSync(path.join(dir, d)).filter((f) => f.endsWith('.json')).sort().map((f) => json(`${d}/${f}`)) : []);

/** Everything the app shows except pictures and PDFs. */
export const core = () => ({ lessons: all('lessons'), exams: all('exams'), visuals: json('visuals.json'), slides: fs.existsSync(path.join(dir, 'slides.json')) ? json('slides.json') : {} });

/** Pictures and PDFs, as paths under content/files. */
export const files = () =>
  fs.readdirSync(path.join(dir, 'files'), { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => path.relative(path.join(dir, 'files'), path.join(e.parentPath, e.name)).replaceAll('\\', '/'))
    .sort();
