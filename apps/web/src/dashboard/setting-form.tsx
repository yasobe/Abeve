'use client';

import { parseSetting, showSetting, type AdminSetting } from '@repo/shared';
import { Field } from '@repo/ui';
import { useState } from 'react';
import { setSetting } from '@/app/dashboard/actions';
import { useTranslate } from '@/language';
import { ConfirmAction } from './confirm-action';

export function SettingForm({ setting }: { setting: AdminSetting }) {
  const t = useTranslate();
  const { key, value, updatedAt } = setting;
  const now = showSetting(value);
  /** `null` until someone types, so a value that another admin changed is shown as it is now. */
  const [typed, setTyped] = useState<string | null>(null);
  const next = typed ?? now;
  const fits = parseSetting(setting, next) !== null;

  return (
    <form
      onSubmit={(event) => {
        // Enter in the field. Only the button opens the question.
        event.preventDefault();
      }}
    >
      <Field
        label={t('switches.valueOf', { key })}
        onChangeText={setTyped}
        problem={typed === null || fits ? null : t('switches.badValue')}
        value={next}
      />
      <ConfirmAction
        action={() => setSetting({ key, seenAt: updatedAt, typed: next })}
        confirmLabel={t('switches.confirm')}
        disabled={!fits || next === now}
        label={t('switches.save')}
        onDone={() => {
          setTyped(null);
        }}
        text={t('switches.saveText', { key, from: now, to: next })}
      />
    </form>
  );
}
