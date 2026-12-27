'use client';

import { useId, useState } from 'react';
import type { TabsProps } from './component.types';
import { moveFocus } from './move-focus';

export function Tabs({ label, tabs }: TabsProps) {
  const id = useId();
  const [open, setOpen] = useState(tabs[0]?.id);
  return (
    <div className="ui-tabs">
      <div
        aria-label={label}
        onKeyDown={(event) => {
          const isRtl = getComputedStyle(event.currentTarget).direction === 'rtl';
          moveFocus(
            event,
            'tab',
            isRtl ? 'ArrowLeft' : 'ArrowRight',
            isRtl ? 'ArrowRight' : 'ArrowLeft',
          );
        }}
        role="tablist"
      >
        {tabs.map((tab) => (
          <button
            aria-controls={`${id}-panel`}
            aria-selected={tab.id === open}
            className="ui-tab"
            id={`${id}-${tab.id}`}
            key={tab.id}
            onClick={() => {
              setOpen(tab.id);
            }}
            onFocus={() => {
              setOpen(tab.id);
            }}
            role="tab"
            tabIndex={tab.id === open ? 0 : -1}
            type="button"
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div
        aria-labelledby={`${id}-${String(open)}`}
        id={`${id}-panel`}
        role="tabpanel"
        tabIndex={0}
      >
        {tabs.find((tab) => tab.id === open)?.content}
      </div>
    </div>
  );
}
