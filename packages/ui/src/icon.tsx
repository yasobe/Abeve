import { ICONS, type IconName } from './icons';

/** Always next to words that say the same, so a screen reader skips it. */
export function Icon({ name }: { name: IconName }) {
  return (
    <svg aria-hidden className="ui-icon" viewBox="0 0 256 256">
      <path d={ICONS[name]} />
    </svg>
  );
}
