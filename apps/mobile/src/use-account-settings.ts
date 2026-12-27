import type { PlainMessageKey, UserSettings, UserSettingsRepository } from '@repo/shared';
import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useConnection } from './connection';
import { settingsKey } from './lib/kept-data';
import { useProblemOf } from './use-action';

export type SettingsPart = 'notifications' | 'privacy';
interface Change {
  changes: Partial<UserSettings>;
  save: () => Promise<UserSettings>;
}

/**
 * The settings of the account. A change is shown at once, and goes back if it was not saved. Changes of
 * one part are sent one after the other, so the last choice is the one that stays.
 */
export function useAccountSettings(settings: UserSettingsRepository, userId: string) {
  const client = useQueryClient();
  const { reconnects } = useConnection();
  const queryKey = settingsKey(userId);
  const { data, isError, isFetching, refetch } = useQuery({
    queryKey,
    queryFn: () => settings.get(),
  });
  useEffect(() => {
    void refetch({ cancelRefetch: false });
  }, [refetch, reconnects]);

  const problemOf = useProblemOf();
  const [problems, setProblems] = useState<Partial<Record<SettingsPart, PlainMessageKey | null>>>(
    {},
  );
  const mutationKey = ['save-settings', userId];
  const optionsOf = (part: SettingsPart) => ({
    mutationKey,
    scope: { id: `${part}.${userId}` },
    mutationFn: ({ save }: Change) => save(),
    onSuccess: async (saved: UserSettings, { changes }: Change) => {
      await client.cancelQueries({ queryKey });
      // Only what this change was about: another one may still be on its way.
      const done = Object.fromEntries(
        Object.entries(saved).filter(([name]) => Object.hasOwn(changes, name)),
      ) as Partial<UserSettings>;
      client.setQueryData<UserSettings>(queryKey, (old) => old && { ...old, ...done });
      void client.invalidateQueries({ queryKey });
    },
    onError: (error: Error) => {
      setProblems((old) => ({ ...old, [part]: problemOf(error) }));
    },
  });
  const { mutate: saveNotifications } = useMutation(optionsOf('notifications'));
  const { mutate: savePrivacy } = useMutation(optionsOf('privacy'));

  const waiting = useMutationState({
    filters: { mutationKey, status: 'pending' },
    select: ({ state }) => (state.variables as Change).changes,
  });

  return {
    data: data && waiting.reduce<UserSettings>((all, changes) => ({ ...all, ...changes }), data),
    status:
      isFetching && (data === undefined || isError) ? 'loading' : isError ? 'failed' : 'ready',
    retry: () => void refetch(),
    problems,
    change: (part: SettingsPart, changes: Partial<UserSettings>, save: Change['save']) => {
      setProblems((old) => ({ ...old, [part]: null }));
      (part === 'privacy' ? savePrivacy : saveNotifications)({ changes, save });
    },
  };
}
