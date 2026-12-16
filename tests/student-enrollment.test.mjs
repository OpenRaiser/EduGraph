import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeSubjects, enrollmentFor, selectionOf, courseState } from '../web/student-enrollment.mjs';

test('grade presets reflect progression and are independent of the textbook inventory', () => {
  const active = n => enrollmentFor('grade' + n).active;
  for (let n = 1; n <= 6; n++) {
    assert.ok(active(n).includes('science'));
    assert.ok(!active(n).some(s=>['biology','geography','physics','chemistry'].includes(s)));
    assert.equal(active(n).includes('english'), n >= 3);
    assert.equal(active(n).includes('information-technology'), n >= 3);
  }
  assert.ok(active(7).includes('geography') && active(7).includes('biology'));
  assert.ok(!active(7).includes('physics'));
  assert.ok(active(8).includes('physics') && !active(8).includes('chemistry'));
  assert.ok(active(9).includes('chemistry') && !active(9).includes('biology'));
  assert.ok(active(11).includes('mathematics') && active(12).includes('mathematics'));
  assert.deepEqual(active(13), ['mathematics']);
  assert.deepEqual(gradeSubjects('invalid'), []);
});

test('prior study is distinct from an unavailable course and from uncertain progress', () => {
  const e = enrollmentFor(9);
  assert.equal(courseState(e,'biology'),'prior');
  assert.equal(courseState(e,'geography'),'prior');
  assert.equal(courseState(e,'japanese'),'not_studied');
  assert.equal(courseState(e,'english'),'active');
  assert.equal(courseState(undefined,'japanese'),'unknown');
  assert.equal(courseState(e,'made-up'),'unknown');
});

test('manual choices round trip without converting the legacy 18-subject roster into enrollment', () => {
  const model = {byKey:new Map([['j',{subject:'japanese'}],['e',{subject:'english'}]])};
  const old = {curKey:'j',bookmarks:{english:'e'},courses:{japanese:{mode:'auto',key:'j'},english:{mode:'unknown'}}};
  assert.ok(!enrollmentFor(1,old,model).active.includes('japanese'));
  assert.ok(!enrollmentFor(1,old,model).active.includes('english'));
  old.courses.japanese.mode = 'manual';
  assert.ok(enrollmentFor(1,old,model).active.includes('japanese'));
  assert.ok(enrollmentFor(1,{bookmarks:{english:'e'}},model).active.includes('english'));
  const selected = enrollmentFor(7).active.filter(s => s !== 'english').concat('russian');
  const e = enrollmentFor(7,{...old,selection:selectionOf(7,selected)},model);
  assert.deepEqual(e.active,selected);
  assert.ok(!e.active.includes('japanese'));
  assert.equal(courseState(e,'russian'),'active');
});
