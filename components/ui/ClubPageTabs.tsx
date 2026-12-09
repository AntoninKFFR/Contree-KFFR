"use client";

import { useId, type KeyboardEvent, type ReactNode } from "react";

export function ClubPageTabs<T extends string>({ label, tabs, active, onChange, children }: {
  label: string;
  tabs: readonly { id: T; label: string; count?: number }[];
  active: T;
  onChange: (id: T) => void;
  children: ReactNode;
}) {
  const prefix = useId();
  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = tabs.length - 1;
    let target: number;
    switch (event.key) {
      case "ArrowLeft": target = index === 0 ? last : index - 1; break;
      case "ArrowRight": target = index === last ? 0 : index + 1; break;
      case "Home": target = 0; break;
      case "End": target = last; break;
      default: return;
    }
    event.preventDefault();
    const next = tabs[target].id;
    onChange(next);
    document.getElementById(`${prefix}-tab-${next}`)?.focus();
  }

  return <>
    <div aria-label={label} className="club-social-tabs" role="tablist">
      {tabs.map((tab, index) => <button
        aria-controls={`${prefix}-panel-${tab.id}`} aria-selected={active === tab.id}
        id={`${prefix}-tab-${tab.id}`} key={tab.id} onClick={() => onChange(tab.id)} onKeyDown={event => navigate(event, index)}
        role="tab" tabIndex={active === tab.id ? 0 : -1} type="button"
      >{tab.label}{tab.count !== undefined ? <small>{" "}{tab.count}</small> : null}</button>)}
    </div>
    {tabs.map(tab => <div aria-labelledby={`${prefix}-tab-${tab.id}`} hidden={active !== tab.id}
      id={`${prefix}-panel-${tab.id}`} key={tab.id} role="tabpanel" className="club-social-panel"
      tabIndex={active === tab.id ? 0 : undefined}
    >{active === tab.id ? children : null}</div>)}
  </>;
}
