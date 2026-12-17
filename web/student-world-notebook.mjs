// The public practice links name a fixed classroom item. Never take a stem,
// concept key, operation, answer, or student note from URL parameters.
import { NODE_BY_ID, WORLDS } from './student-world-engine.mjs';

const linear = ['去分母', '去括号', '移项', '合并同类项', '系数化为1'];
const functionQuiz = {
  node: 'j_lfun', operations: ['识别系数', '判断增减性'],
  primary: '已知一次函数 y=-3x+2，下列哪项正确？\nA. k=3, b=2, y随x增大而增大\nB. k=-3, b=2, y随x增大而减小\nC. k=-3, b=-2, y随x增大而减小\nD. 不是一次函数，因为k<0',
  retest: '【迁移复测】已知一次函数 y=-2x+5，下列哪项正确？\nA. k=2, b=5, y随x增大而增大\nB. k=-2, b=-5, y随x增大而减小\nC. k=-2, b=5, y随x增大而减小\nD. 不是一次函数，因为k<0',
};

// Shared with the offline experiment runner. Answer labels and grading
// functions stay in the runner, outside the learner's prompt.
export const WORLD_ITEMS = {
  s1_alg: {
    node: 'j_alg', operations: ['代入求值', '乘方'],
    primary: '当 x=-1，y=2 时，求代数式 2x²−3xy+y 的值。',
    retest: '【迁移复测】当 x=-2，y=1 时，求代数式 x²−2xy+3y 的值。',
  },
  s2_lin1: {
    node: 'j_lin1', operations: linear, retestOperations: linear.slice(0, -1),
    primary: '解一元一次方程：(x−1)/3 − (x−2)/2 = 1，求 x 的值。',
    retest: '【迁移复测】解一元一次方程：(x+1)/2 − (x−1)/3 = 1，求 x 的值。',
  },
  s3_sys2: {
    node: 'j_sys2', operations: ['加减消元', '回代'],
    primary: '解二元一次方程组：{ 2x + y = 5, x − y = 1 }，求 x 和 y 的值。',
    retest: '【迁移复测】解二元一次方程组：{ 3x + y = 7, x − y = 1 }，求 x 和 y 的值。',
  },
  s4_summer: {
    node: 'j_lin1', operations: linear,
    primary: '【暑假返校直接抽查】解一元一次方程：(x−3)/4 + (x−1)/2 = 4，求 x 的值。',
    retest: '【返校复测】解一元一次方程：(x+1)/4 + (x+1)/2 = 3，求 x 的值。',
  },
  s5_fexp: {
    node: 'j_fexp', operations: ['因式分解', '约分', '确定取值范围'],
    primary: '化简分式 (x²−5x+6)/(x²−4)，并写出使原分式有意义的 x 的取值范围。',
    retest: '【迁移复测】化简分式 (x²−4x+3)/(x²−9)，并写出使原分式有意义的 x 的取值范围。',
  },
  s6_lfun: functionQuiz,
  s2_acc_pyth: {
    node: 'j_pyth', operations: ['求斜边', '开平方'],
    primary: '在直角三角形 ABC 中，∠C=90°，AC=9 cm，BC=12 cm，求斜边 AB 的长度。',
    retest: '【随堂加练】在直角三角形 ABC 中，∠C=90°，AC=5 cm，BC=12 cm，求斜边 AB 的长度。',
  },
  s3_acc_lfun: {
    ...functionQuiz, retest: functionQuiz.retest.replace('迁移复测', '随堂加练'),
  },
};
const standard = ['s1_alg', 's2_lin1', 's3_sys2', 's4_summer', 's5_fexp', 's6_lfun'];
const accelerated = { 2:'s2_acc_pyth', 3:'s3_acc_lfun' };

export function worldTask(world, stage, round = 'primary') {
  if (!Object.hasOwn(WORLDS, world) || !Number.isInteger(stage) || stage < 1 || stage > standard.length ||
      !['primary','retest'].includes(round)) return null;
  const id = (world === 'accelerated' && accelerated[stage]) || standard[stage - 1];
  const item = WORLD_ITEMS[id];
  const { key, name } = NODE_BY_ID.get(item.node);
  const operations = round === 'retest' ? item.retestOperations ?? item.operations : item.operations;
  return { world, stage, round, id, key, name, operations:[...operations], question:item[round] };
}

export function readWorldPractice(hash) {
  if (typeof hash !== 'string' || !hash.startsWith('#') || hash.length > 256) return null;
  const query = new URLSearchParams(hash.slice(1));
  for (const k of query.keys()) {
    if (!['world','stage','profile','round'].includes(k) || query.getAll(k).length !== 1) return null;
  }
  const profileKey = query.get('profile');
  if (!/^custom-[a-z0-9][a-z0-9_-]{0,95}$/i.test(profileKey) || !/^[1-6]$/.test(query.get('stage'))) return null;
  const task = worldTask(query.get('world'), Number(query.get('stage')), query.get('round') ?? 'primary');
  // A single-line composer strips line breaks. Preserve a separator between
  // answer choices so pressing Enter still identifies the exact practice item.
  return task && { profileKey, ...task, question: task.question.replace(/[\r\n]+/g, ' ') };
}
