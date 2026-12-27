import { Fragment } from 'react';
import { getTranslate } from '@/server/locale';
import { SmartLink } from './smart-link';

export async function TaskLinks({ numbers }: { numbers: readonly number[] }) {
  const t = await getTranslate();
  return numbers.map((number, i) => (
    <Fragment key={number}>
      {i > 0 && ', '}
      <SmartLink href={`/project/tasks#task-${number}`}>{t('project.task', { number })}</SmartLink>
    </Fragment>
  ));
}
