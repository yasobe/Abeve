'use client';

import { LOOKS, type LookChoice } from '@repo/shared';
import {
  BarChart,
  Button,
  ConfirmDialog,
  DateField,
  EmptyState,
  ErrorState,
  Field,
  Icon,
  ICONS,
  ItemCard,
  List,
  Loading,
  Menu,
  Message,
  Sheet,
  Table,
  Tabs,
  type IconName,
} from '@repo/ui';
import { useState, useTransition } from 'react';
import { chooseLook } from '@/app/project/design/actions';
import { useTranslate } from '@/language';
import { Tag } from './tag';

/** Every component with sample content, in the look that is on now. */
export function DesignBoard({ look }: { look: LookChoice }) {
  const t = useTranslate();
  const [, startTransition] = useTransition();
  return (
    <>
      <Menu
        chosen={look}
        closeLabel={t('action.close')}
        items={LOOKS.map((id) => ({ id, label: t(`look.${id}`) }))}
        label={t('look.now', { name: t(`look.${look}`) })}
        onSelect={(next) => {
          startTransition(() => chooseLook(next));
        }}
      />
      <Words />
      <Controls />
      <Windows />
      <Data />
    </>
  );
}

function Words() {
  const t = useTranslate();
  return (
    <>
      <h2>{t('design.texts')}</h2>
      <h3>{t('design.row')}</h3>
      <p>{t('design.body')}</p>
      <p>
        <strong>{t('design.strong')}</strong>
      </p>
      <p className="quiet">{t('design.small')}</p>
      <h2>{t('design.messages')}</h2>
      <Message>{t('design.notice')}</Message>
      <Message kind="problem">{t('design.failed')}</Message>
      <p>
        <Tag>{t('design.closed')}</Tag> <Tag tone="attention">{t('design.open')}</Tag>{' '}
        <Tag tone="unknown">{t('project.unknown')}</Tag>
      </p>
      <h2>{t('design.icons')}</h2>
      <div className="icons">
        {(Object.keys(ICONS) as IconName[]).map((name) => (
          <Icon key={name} name={name} />
        ))}
      </div>
    </>
  );
}

function Buttons() {
  const t = useTranslate();
  return (
    <div className="ui-buttons">
      <Button kind="main" label={t('design.main')} />
      <Button label={t('design.plain')} />
      <Button kind="quiet" label={t('design.quiet')} />
      <Button kind="danger" label={t('design.danger')} />
      <Button disabled label={t('design.off')} />
    </div>
  );
}

function Controls() {
  const t = useTranslate();
  const [name, setName] = useState('');
  const [day, setDay] = useState('');
  const [action, setAction] = useState<'rename' | 'copy' | null>(null);
  return (
    <>
      <h2>{t('design.buttons')}</h2>
      <Buttons />
      <h2>{t('design.fields')}</h2>
      <Field label={t('design.name')} onChangeText={setName} value={name} />
      <Field kind="search" label={t('items.search')} />
      <Field label={t('design.wrong')} problem={t('design.problem')} />
      <DateField label={t('design.date')} onChange={setDay} value={day} />
      <h2>{t('design.choices')}</h2>
      <Menu
        closeLabel={t('action.close')}
        items={(['rename', 'copy'] as const).map((id) => ({ id, label: t(`design.${id}`) }))}
        label={t('design.menu')}
        onSelect={setAction}
      />
      <p role="status">{action !== null && t('design.chosen', { name: t(`design.${action}`) })}</p>
      <h2>{t('design.tabs')}</h2>
      <Tabs
        label={t('design.tabs')}
        tabs={(['first', 'second', 'third'] as const).map((id) => ({
          id,
          label: t(`design.${id}`),
          content: t('design.tabText', { name: t(`design.${id}`) }),
        }))}
      />
    </>
  );
}

function Windows() {
  const t = useTranslate();
  const [open, setOpen] = useState<'sheet' | 'dialog' | null>(null);
  const close = () => {
    setOpen(null);
  };
  return (
    <>
      <h2>{t('design.windows')}</h2>
      <div className="ui-buttons">
        <Button
          label={t('design.openSheet')}
          onPress={() => {
            setOpen('sheet');
          }}
        />
        <Button
          label={t('design.openDialog')}
          onPress={() => {
            setOpen('dialog');
          }}
        />
      </div>
      <Sheet
        closeLabel={t('action.close')}
        isOpen={open === 'sheet'}
        onClose={close}
        title={t('design.sheet')}
      >
        <p>{t('design.sheetText')}</p>
      </Sheet>
      <ConfirmDialog
        cancelLabel={t('action.cancel')}
        confirmLabel={t('design.confirm')}
        isOpen={open === 'dialog'}
        onCancel={close}
        onConfirm={close}
        text={t('design.dialogText')}
        title={t('design.dialog')}
      />
    </>
  );
}

const COUNTS = [
  ['open', 12],
  ['waiting', 5],
  ['closed', 21],
] as const;

function Rows() {
  const t = useTranslate();
  return (
    <List
      empty={null}
      entries={['first', 'second'] as const}
      footer={<Button label={t('items.more')} />}
      keyOf={(id) => id}
      renderEntry={(id) => <ItemCard subtitle={t('design.small')} title={t(`design.${id}`)} />}
    />
  );
}

function Data() {
  const t = useTranslate();
  return (
    <>
      <h2>{t('design.data')}</h2>
      <Rows />
      <Table
        caption={t('design.table')}
        columns={[t('design.state'), t('design.count')]}
        rows={COUNTS.map(([name, count]) => [t(`design.${name}`), count])}
      />
      <BarChart
        bars={COUNTS.map(([name, value]) => ({ label: t(`design.${name}`), value }))}
        title={t('design.table')}
      />
      <h2>{t('design.states')}</h2>
      <Loading label={t('status.loading')} />
      <EmptyState text={t('design.empty')} />
      <ErrorState
        onRetry={() => undefined}
        retryLabel={t('action.retry')}
        text={t('design.failed')}
      />
    </>
  );
}

/** A little of everything, so all the looks can be compared on one page. */
export function DesignSample({ look, theme }: { look: LookChoice; theme: 'light' | 'dark' }) {
  const t = useTranslate();
  return (
    <>
      <h2>{t(`look.${look}`)}</h2>
      <p>{t(`settings.theme.${theme}`)}</p>
      <Rows />
      <Buttons />
      <Message>{t('design.notice')}</Message>
    </>
  );
}
