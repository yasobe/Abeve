import type { AuthService } from '@repo/shared';
import { useState } from 'react';
import { ActionButton, Page, Paragraph, Problem, useAction } from './form';

interface AccountScreenProps {
  auth: AuthService;
  email: string;
  saveTextFile: (name: string, text: string) => Promise<void>;
  onBack: () => void;
}

export function AccountScreen({ auth, email, saveTextFile, onBack }: AccountScreenProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const { isBusy, problem, run } = useAction();

  if (isDeleting) {
    return (
      <Page title="מחיקת החשבון">
        <Paragraph>{`כל המידע של ${email} יימחק לתמיד. אי אפשר לשחזר אותו.`}</Paragraph>
        {problem !== null && <Problem>{problem}</Problem>}
        <ActionButton
          disabled={isBusy}
          kind="danger"
          label="כן, למחוק לתמיד"
          onPress={() => void run(() => auth.deleteAccount())}
        />
        <ActionButton
          disabled={isBusy}
          label="ביטול"
          onPress={() => {
            setIsDeleting(false);
          }}
        />
      </Page>
    );
  }

  const exportData = async () => {
    await saveTextFile('my-data.json', JSON.stringify(await auth.exportData(), null, 2));
  };
  return (
    <Page title="החשבון שלי">
      <Paragraph>{email}</Paragraph>
      {problem !== null && <Problem>{problem}</Problem>}
      <ActionButton label="חזרה" onPress={onBack} />
      <ActionButton
        disabled={isBusy}
        label="הורדת המידע שלי"
        onPress={() => void run(exportData)}
      />
      <ActionButton
        disabled={isBusy}
        label="יציאה"
        onPress={() => void run(() => auth.signOut())}
      />
      <ActionButton
        disabled={isBusy}
        label="יציאה מכל המכשירים"
        onPress={() => void run(() => auth.signOutEverywhere())}
      />
      <ActionButton
        disabled={isBusy}
        label="מחיקת החשבון"
        onPress={() => {
          setIsDeleting(true);
        }}
      />
    </Page>
  );
}
