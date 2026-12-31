export type Domain = 'fundamentals' | 'environment' | 'best-practices' | 'hardware';
export type Text = { en: string; th: string };

export interface Question {
  id: string;
  domain: Domain;
  lesson: string;
  stem: string;
  /** one picture, or several separated by commas */
  image?: string;
  visual?: string;
  /** a picture that would give the answer away, so it is shown with the explanation */
  after?: string;
  options: { text: string; image?: string }[];
  correct: number[];
  why: Text;
  /** index of the lesson card that explains it */
  card?: number;
}

export interface Card {
  title: Text;
  body: Text;
  /** plain-words explanation with an example, printed on the cheat sheet */
  explain?: Text;
  /** one visual id, or several separated by commas */
  visual?: string;
}

export interface Lesson {
  id: string;
  course: 'core1' | 'core2' | 'daqmx';
  number: number;
  domain: Domain;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  title: Text;
  summary: Text;
  cards: Card[];
  traps: Text[];
  flash: { id: string; q: Text; a: Text }[];
  questions: Question[];
}

export interface Exam {
  id: string;
  title: string;
  kind: 'new' | 'classic';
  minutes: number;
  passPercent: number;
  questions: Question[];
}

export interface Visual {
  id: string;
  png: string;
  gif?: string;
  /** what LabVIEW returned when the pictured VI ran, one "label = value" per line */
  result?: string;
  alt: Text;
}
