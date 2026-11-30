// Every Quiz Zone, by language. Each bank is { sections, questions } and each lessons map is { sectionSlug: lesson }.
import { C_BANK } from './c.js';
import { LESSONS as C_LESSONS } from './lessons.js';
import { JS_BANK } from './js.js';
import { JS_LESSONS } from './jsLessons.js';
import { PY_BANK } from './python.js';
import { PY_LESSONS } from './pythonLessons.js';

export const PRACTICE = { c: C_BANK, javascript: JS_BANK, python: PY_BANK };
export const PRACTICE_LESSONS = { c: C_LESSONS, javascript: JS_LESSONS, python: PY_LESSONS };
export const PRACTICE_LANGUAGES = Object.keys(PRACTICE);
