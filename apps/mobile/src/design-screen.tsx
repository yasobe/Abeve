import { LOOKS, THEMES } from '@repo/shared';
import {
  AppText,
  BarChart,
  Button,
  Choice,
  ConfirmDialog,
  DateField,
  EmptyState,
  ErrorState,
  Field,
  Icon,
  ICONS,
  ItemCard,
  Line,
  Loading,
  Menu,
  Message,
  Sheet,
  spacing,
  Table,
  Tabs,
  Toggle,
  type IconName,
} from '@repo/ui/native';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Page } from './page';
import { usePreferences, useTranslate } from './preferences';

/** Every component with sample content, to see what a look does before it reaches a real screen. */
export function DesignScreen({ onClose }: { onClose: () => void }) {
  const { t, preferences, set } = usePreferences();
  return (
    <Page title={t('design.title')}>
      <AppText>{t('design.about')}</AppText>
      <Menu
        chosen={preferences.look}
        closeLabel={t('action.close')}
        items={LOOKS.map((id) => ({ id, label: t(`look.${id}`) }))}
        label={t('look.now', { name: t(`look.${preferences.look}`) })}
        onSelect={(look) => {
          set({ look });
        }}
      />
      <Choice
        label={t('settings.theme')}
        onChange={(theme) => {
          set({ theme });
        }}
        options={THEMES.map((value) => ({ value, label: t(`settings.theme.${value}`) }))}
        value={preferences.theme}
      />
      <Words />
      <Fields />
      <Choices />
      <Windows />
      <Data />
      <Part title={t('design.icons')}>
        <View style={styles.row}>
          {(Object.keys(ICONS) as IconName[]).map((name) => (
            <Icon key={name} name={name} />
          ))}
        </View>
      </Part>
      <Button label={t('action.back')} onPress={onClose} />
    </Page>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.part}>
      <AppText kind="heading">{title}</AppText>
      {children}
    </View>
  );
}

function Words() {
  const t = useTranslate();
  const nothing = () => undefined;
  return (
    <>
      <Part title={t('design.texts')}>
        <AppText kind="row">{t('design.row')}</AppText>
        <AppText>{t('design.body')}</AppText>
        <AppText isBold>{t('design.strong')}</AppText>
        <AppText color="textMuted" kind="small">
          {t('design.small')}
        </AppText>
      </Part>
      <Part title={t('design.buttons')}>
        <Button kind="main" label={t('design.main')} onPress={nothing} />
        <Button label={t('design.plain')} onPress={nothing} />
        <Button kind="quiet" label={t('design.quiet')} onPress={nothing} />
        <Button kind="danger" label={t('design.danger')} onPress={nothing} />
        <Button disabled label={t('design.off')} onPress={nothing} />
      </Part>
      <Part title={t('design.messages')}>
        <Message>{t('design.notice')}</Message>
        <Message kind="problem">{t('design.failed')}</Message>
      </Part>
    </>
  );
}

function Fields() {
  const { t, locale } = usePreferences();
  const [name, setName] = useState('');
  const [day, setDay] = useState('');
  const [search, setSearch] = useState('');
  return (
    <Part title={t('design.fields')}>
      <Field label={t('design.name')} onChangeText={setName} value={name} />
      <Field kind="search" label={t('items.search')} onChangeText={setSearch} value={search} />
      <Field label={t('design.wrong')} problem={t('design.problem')} value="" />
      <DateField
        closeLabel={t('action.close')}
        emptyLabel={t('design.noDate')}
        label={t('design.date')}
        locale={locale}
        nextLabel={t('action.next')}
        onChange={setDay}
        previousLabel={t('action.previous')}
        value={day}
      />
    </Part>
  );
}

function Choices() {
  const t = useTranslate();
  const [action, setAction] = useState<'rename' | 'copy' | null>(null);
  const [value, setValue] = useState<'first' | 'second'>('first');
  const [isOn, setIsOn] = useState(true);
  const tab = (id: 'first' | 'third') => ({
    id,
    label: t(`design.${id}`),
    content: <AppText>{t('design.tabText', { name: t(`design.${id}`) })}</AppText>,
  });
  return (
    <>
      <Part title={t('design.choices')}>
        <Menu
          closeLabel={t('action.close')}
          items={(['rename', 'copy'] as const).map((id) => ({ id, label: t(`design.${id}`) }))}
          label={t('design.menu')}
          onSelect={setAction}
        />
        {action !== null && (
          <AppText>{t('design.chosen', { name: t(`design.${action}`) })}</AppText>
        )}
        <Choice
          label={t('design.choice')}
          onChange={setValue}
          options={(['first', 'second'] as const).map((id) => ({
            value: id,
            label: t(`design.${id}`),
          }))}
          value={value}
        />
        <Toggle label={t('design.toggle')} onChange={setIsOn} value={isOn} />
      </Part>
      <Part title={t('design.tabs')}>
        <Tabs label={t('design.tabs')} tabs={[tab('first'), tab('third')]} />
      </Part>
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
    <Part title={t('design.windows')}>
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
      <Sheet
        closeLabel={t('action.close')}
        isOpen={open === 'sheet'}
        onClose={close}
        title={t('design.sheet')}
      >
        <AppText>{t('design.sheetText')}</AppText>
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
    </Part>
  );
}

const COUNTS = [
  ['open', 12],
  ['waiting', 5],
  ['closed', 21],
] as const;

function Data() {
  const { t } = usePreferences();
  return (
    <>
      <Part title={t('design.data')}>
        <View style={styles.wide}>
          <ItemCard subtitle={t('design.small')} title={t('design.first')} />
          <Line />
          <ItemCard subtitle={t('design.small')} title={t('design.second')} />
        </View>
        <Table
          caption={t('design.table')}
          columns={[t('design.state'), t('design.count')]}
          rows={COUNTS.map(([name, count]) => [t(`design.${name}`), count])}
        />
        <BarChart
          bars={COUNTS.map(([name, value]) => ({ label: t(`design.${name}`), value }))}
          title={t('design.table')}
        />
      </Part>
      <Part title={t('design.states')}>
        <Loading label={t('status.loading')} />
        <EmptyState text={t('design.empty')} />
        <ErrorState
          onRetry={() => undefined}
          retryLabel={t('action.retry')}
          text={t('design.failed')}
        />
      </Part>
    </>
  );
}

const styles = StyleSheet.create({
  part: { gap: spacing.medium, paddingTop: spacing.large },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.medium },
  // Rows bring their own space at the sides.
  wide: { marginHorizontal: -spacing.page },
});
