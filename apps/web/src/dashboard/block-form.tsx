'use client';

import { BLOCK_REASONS, RELEASE_REASONS } from '@repo/shared';
import { useState } from 'react';
import { setBlocked } from '@/app/dashboard/actions';
import { useTranslate } from '@/language';
import { ConfirmAction } from './confirm-action';
import { Select } from './fields';

interface BlockFormProps {
  userId: string;
  email: string;
  isBlocked: boolean;
}

/** Blocks a person, or releases someone who is blocked. Nothing happens without a reason. */
export function BlockForm({ userId, email, isBlocked }: BlockFormProps) {
  const t = useTranslate();
  const [reason, setReason] = useState('');
  const reasons = isBlocked ? RELEASE_REASONS : BLOCK_REASONS;

  return (
    <form>
      <Select
        label={t('dashboard.reason')}
        onChange={setReason}
        options={[
          { value: '', label: t('users.chooseReason') },
          ...reasons.map((value) => ({ value, label: t(`reason.${value}`) })),
        ]}
        value={reason}
      />
      <ConfirmAction
        action={() => setBlocked({ userId, blocked: !isBlocked, reason })}
        confirmLabel={t(isBlocked ? 'users.releaseConfirm' : 'users.blockConfirm')}
        disabled={!reasons.some((known) => known === reason)}
        label={t(isBlocked ? 'users.release' : 'users.block')}
        onDone={() => {
          setReason('');
        }}
        text={t(isBlocked ? 'users.releaseText' : 'users.blockText', { email })}
      />
    </form>
  );
}
