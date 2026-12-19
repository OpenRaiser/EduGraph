// Editable defaults for the six-year primary / three-year junior route.
// These are simulator choices within EduGraph's subject inventory, not an
// assertion about the timetable of any particular school or student.
import { SUBJECTS } from './model.mjs';

export function gradeSubjects(grade, schoolSystem = '6-3') {
  const n = Number(String(grade).replace(/^grade/, ''));
  if (!Number.isInteger(n) || n < 1 || n > 16) return [];
  if (n > 12) return ['mathematics']; // the only university subject in this release
  const is54 = schoolSystem === '5-4';
  const subjects = ['mathematics', 'chinese', 'politics', 'physical-education'];
  if (n >= 3) subjects.push('english');
  if ((n >= 3 && n <= 8) || n >= 10) subjects.push('information-technology');
  if (n <= (is54 ? 5 : 6)) subjects.push('science');
  if (n >= (is54 ? 6 : 7)) subjects.push('history');
  if ((n >= (is54 ? 6 : 7) && n <= 8) || n >= 10) subjects.push('geography', 'biology');
  if (n >= 8) subjects.push('physics');
  if (n >= (is54 ? 8 : 9)) subjects.push('chemistry');
  if (n <= 7) subjects.push('music', 'fine-arts');
  else subjects.push('arts');
  if (n >= 10) subjects.push('general-technology');
  return subjects;
}

// Preserve only deliberate choices from older profiles. An old auto-generated
// list, including a browser cursor selected from it, is not a course selection.
export function enrollmentFor(grade, profile = {}, model, order = Object.keys(SUBJECTS)) {
  const n = Number(String(grade).replace(/^grade/, ''));
  const schoolSystem = profile?.schoolSystem === '5-4' || profile?.school_system === '5-4' ? '5-4' : '6-3';
  const defaults = new Set(gradeSubjects(n, schoolSystem));
  const active = new Set(defaults);
  const prior = new Set();
  for (let g = 1; g < n && g <= 12; g++) {
    for (const s of gradeSubjects(g, schoolSystem)) prior.add(s);
  }
  if (profile.selection) {
    for (const s of Array.isArray(profile.selection.add) ? profile.selection.add : []) active.add(s);
    for (const s of Array.isArray(profile.selection.remove) ? profile.selection.remove : []) active.delete(s);
  } else {
    for (const [s, course] of Object.entries(profile.courses ?? {})) {
      if (course?.mode === 'manual') active.add(s);
    }
    for (const k of [profile.curKey, ...Object.values(profile.bookmarks ?? {})]) {
      const subject = model?.byKey.get(k)?.subject;
      if (subject && !profile.courses?.[subject]) active.add(subject);
    }
  }
  return {
    active: order.filter(s => active.has(s)),
    prior: order.filter(s => prior.has(s) && !active.has(s)),
    defaults: order.filter(s => defaults.has(s)),
    schoolSystem,
  };
}

export function selectionOf(grade, active, schoolSystem = '6-3') {
  const defaults = gradeSubjects(grade, schoolSystem);
  return { add:active.filter(s => !defaults.includes(s)), remove:defaults.filter(s => !active.includes(s)) };
}

// Missing a book or a mapping says nothing about whether the subject was taken.
// A prior course also cannot establish mastery of every point in that course.
export function courseState(enrollment, subject) {
  if (!subject || !Object.hasOwn(SUBJECTS, subject) || !Array.isArray(enrollment?.active)) return 'unknown';
  if (enrollment.active.includes(subject)) return 'active';
  if (enrollment.prior?.includes(subject)) return 'prior';
  return 'not_studied';
}
