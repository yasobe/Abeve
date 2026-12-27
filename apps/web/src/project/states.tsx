import type { PlainMessageKey } from '@repo/shared';
import type { Project, Stage, Task } from '@repo/shared/project';
import { getTranslate } from '@/server/locale';
import { Tag, type Tone } from './tag';

type Look = readonly [PlainMessageKey, Tone];
type Looks<State extends string> = Record<State, Look>;

const STAGE: Looks<Stage['state']> = {
  merged: ['stages.merged', 'plain'],
  built: ['stages.built', 'attention'],
  planned: ['stages.planned', 'plain'],
  unknown: ['project.unknown', 'unknown'],
};
const TASK: Looks<Task['state']> = {
  open: ['tasks.open', 'attention'],
  later: ['tasks.later', 'plain'],
  done: ['tasks.done', 'plain'],
  unknown: ['tasks.stateUnknown', 'unknown'],
};
const IPHONE: Looks<Task['iphone']> = {
  yes: ['tasks.iphone.yes', 'plain'],
  partly: ['tasks.iphone.partly', 'plain'],
  no: ['tasks.iphone.no', 'plain'],
  unknown: ['tasks.iphone.unknown', 'unknown'],
};
const SERVICE: Looks<Project['services'][number]['state']> = {
  connected: ['control.connected', 'plain'],
  substitute: ['control.substitute', 'attention'],
  off: ['control.off', 'attention'],
  unknown: ['project.unknown', 'unknown'],
};
const CHECK: Looks<Project['checks'][number]['result']> = {
  passed: ['control.passed', 'plain'],
  failed: ['control.failed', 'attention'],
  unchecked: ['control.unchecked', 'unknown'],
  unknown: ['project.unknown', 'unknown'],
};

async function StateTag({ look: [name, tone] }: { look: Look }) {
  return <Tag tone={tone}>{(await getTranslate())(name)}</Tag>;
}
export const StageTag = ({ state }: Pick<Stage, 'state'>) => <StateTag look={STAGE[state]} />;
export const TaskTag = ({ state }: Pick<Task, 'state'>) => <StateTag look={TASK[state]} />;
export const IphoneTag = ({ answer }: { answer: Task['iphone'] }) => (
  <StateTag look={IPHONE[answer]} />
);
export const ServiceTag = ({ state }: Pick<Project['services'][number], 'state'>) => (
  <StateTag look={SERVICE[state]} />
);
export const CheckTag = ({ result }: Pick<Project['checks'][number], 'result'>) => (
  <StateTag look={CHECK[result]} />
);
