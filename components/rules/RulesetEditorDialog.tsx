"use client";

import type { ReactNode } from "react";
import { AccessibleDialog } from "@/components/ui/AccessibleDialog";
import type { CustomRulesetInput } from "@/engine/rulesets/custom";
import { RulesetConfigurator } from "./RulesetConfigurator";

type Props = {
  description?: string;
  onChange: (value: CustomRulesetInput) => void;
  onClose: () => void;
  onSave: () => void;
  saveDisabled?: boolean;
  saveLabel?: string;
  summary?: ReactNode;
  title: string;
  value: CustomRulesetInput;
};

export function RulesetEditorDialog({
  description, onChange, onClose, onSave, saveDisabled, saveLabel = "Enregistrer les règles", summary, title, value,
}: Props) {
  return <AccessibleDialog
    backdropClassName="club-rules-backdrop"
    description={description}
    footer={<div className="club-rules-footer">
      {summary ? <div className="club-rules-footer-summary">{summary}</div> : null}
      <div className="club-rules-actions">
        <button className="club-multi-link" onClick={onClose} type="button">Annuler</button>
        <button className="club-multi-button club-multi-primary" disabled={saveDisabled} onClick={onSave} type="button">{saveLabel}</button>
      </div>
    </div>}
    minimalHeader
    onClose={onClose}
    title={title}
  >
    <RulesetConfigurator onChange={onChange} value={value} />
  </AccessibleDialog>;
}
