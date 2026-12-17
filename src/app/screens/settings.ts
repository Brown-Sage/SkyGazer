import type { App } from '../App';
import { btn, ce, checkbox, rangeField, selectBox, field } from '../dom';
import {
  ACTION_LABELS,
  ACTION_ORDER,
  DEFAULT_BINDINGS,
  keyLabel,
  type ActionId,
} from '../../content/controls';
import './settings.css';

type SettingsOptions = { inFlight: boolean; section?: 'developer' | 'profile' };

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function renderSettings(app: App, root: HTMLElement, opts: SettingsOptions): void {
  const profile = app.profile;
  const s = profile.data.settings;
  const wrap = ce('div', 'screen-wrap settings-wrap');
  const layout = ce('div', 'settings-layout');
  const sidebar = ce('div', 'settings-nav panel-lite');
  sidebar.setAttribute('role', 'tablist');
  sidebar.setAttribute('aria-label', 'Settings');
  sidebar.setAttribute('aria-orientation', 'vertical');
  layout.append(sidebar);

  if (!opts.inFlight) {
    const head = ce('div', 'screen-head');
    const status = ce('span', 'settings-status');
    status.setAttribute('role', 'status');
    const updateStatus = (): void => {
      const saved = profile.storageAvailable && profile.saveStatus === 'saved';
      const text = saved ? 'Auto-saved on this device' : profile.isReadOnly ? 'Read-only profile' : 'This session only';
      if (status.textContent !== text) status.textContent = text;
      status.classList.toggle('warn', !saved);
    };
    updateStatus();
    wrap.addEventListener('input', updateStatus);
    wrap.addEventListener('change', updateStatus);
    wrap.addEventListener('click', updateStatus);
    head.append(ce('h1', 'screen-title', 'SETTINGS'), status);
    wrap.append(head);
  }

  const tabs: HTMLButtonElement[] = [];
  let activeTab: HTMLButtonElement;
  let activePanel: HTMLElement;

  function section(id: string, title: string, populate: (panel: HTMLElement) => void): void {
    const tab = ce('button', 'settings-tab', title);
    const panel = ce('section', 'settings-card panel-lite');
    tab.type = 'button';
    tab.id = `settings-tab-${id}`;
    tab.dataset.focusKey = tab.id;
    tab.tabIndex = -1;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', 'false');
    panel.id = `settings-${id}`;
    tab.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.hidden = true;

    function activate(): void {
      if (activeTab === tab) return;
      if (activeTab) {
        activeTab.tabIndex = -1;
        activeTab.setAttribute('aria-selected', 'false');
        activePanel.hidden = true;
      }
      activeTab = tab;
      activePanel = panel;
      tab.tabIndex = 0;
      tab.setAttribute('aria-selected', 'true');
      if (!panel.hasChildNodes()) {
        panel.append(ce('h2', 'settings-heading', title));
        populate(panel);
        if (profile.isReadOnly && id !== 'profile') {
          for (const control of panel.querySelectorAll<HTMLInputElement | HTMLButtonElement | HTMLSelectElement>(
            'input:not(#settings-mute), button, select',
          )) {
            control.disabled = true;
          }
          if (id !== 'audio') panel.tabIndex = 0;
          panel.append(ce('p', 'card-note', 'This profile is read-only.'));
        }
      }
      panel.hidden = false;
    }

    const index = tabs.length;
    tabs.push(tab);
    sidebar.append(tab);
    layout.append(panel);
    tab.addEventListener('click', () => {
      activate();
      tab.focus({ preventScroll: true });
    });
    tab.addEventListener('keydown', (e) => {
      let next: number;
      switch (e.key) {
        case 'ArrowUp':
        case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break;
        case 'ArrowDown':
        case 'ArrowRight': next = (index + 1) % tabs.length; break;
        case 'Home': next = 0; break;
        case 'End': next = tabs.length - 1; break;
        default: return;
      }
      e.preventDefault();
      e.stopPropagation();
      tabs[next].click();
      tabs[next].scrollIntoView({ block: 'nearest' });
    });
    if (id === (opts.section ? 'profile' : 'audio')) {
      activate();
      if (!opts.inFlight && opts.section !== 'developer') tab.dataset.autofocus = '1';
    }
  }

  section('audio', 'Audio', (panel) => {
    const mute = checkbox('Mute all sound', app.audio.muted, () => app.toggleMute());
    mute.querySelector('input')!.id = 'settings-mute';
    panel.append(
      mute,
      rangeField('Music volume', 0, 1, 0.05, s.musicGain, percent, (musicGain) => app.updateSettings({ musicGain })),
      rangeField('Effects volume', 0, 1, 0.05, s.sfxGain, percent, (sfxGain) => app.updateSettings({ sfxGain })),
    );
  });
  section('controls', 'Controls', (panel) => renderBindings(app, panel));
  section('gameplay', 'Gameplay', (panel) => {
    const fireMode = selectBox(
      [
        { value: 'hold', label: 'Hold to fire' },
        { value: 'toggle', label: 'Toggle fire' },
      ],
      s.fireMode,
      (v) => app.updateSettings({ fireMode: v as 'hold' | 'toggle' }),
    );
    panel.append(
      field('Fire mode', fireMode),
      checkbox('Tutorial hints', s.tutorialHints, (tutorialHints) => app.updateSettings({ tutorialHints })),
    );
  });
  section('display', 'Display', (panel) => {
    panel.append(
      rangeField('Screen shake', 0, 1, 0.05, s.shake, percent, (shake) => app.updateSettings({ shake })),
      rangeField('Effects density', 0.35, 1, 0.05, s.fxDensity, percent, (fxDensity) => app.updateSettings({ fxDensity })),
    );
  });
  section('accessibility', 'Accessibility', (panel) => {
    panel.append(
      checkbox('Reduce flashes', s.reduceFlashes, (reduceFlashes) => app.updateSettings({ reduceFlashes })),
      checkbox('Reduce motion', s.reduceMotion, (reduceMotion) => app.updateSettings({ reduceMotion })),
      checkbox('High-contrast shots', s.highContrast, (highContrast) => app.updateSettings({ highContrast })),
      ce('p', 'card-note', 'These options don’t affect your score.'),
    );
  });
  section('profile', 'Profile & Data', (panel) => renderProfile(app, panel, opts));
  wrap.append(layout);
  root.append(wrap);
}

function renderBindings(app: App, panel: HTMLElement): void {
  const grid = ce('div', 'bindings-grid');
  const keys = new Map<ActionId, HTMLButtonElement>();
  let capturing: ActionId | null = null;

  function updateKeys(): void {
    const bindings = app.profile.data.settings.bindings;
    for (const [id, key] of keys) {
      const listening = capturing === id;
      key.classList.toggle('capturing', listening);
      key.textContent = listening ? 'Press a key…' : keyLabel(bindings[id]);
      key.setAttribute('aria-label', `${ACTION_LABELS[id]}: ${key.textContent}`);
    }
  }

  function cancelCapture(): void {
    app.input.bindCapture = null;
    capturing = null;
    updateKeys();
  }

  for (const id of ACTION_ORDER) {
    const row = ce('div', 'binding-row');
    const key = btn('', 'binding-btn', () => {
      if (capturing === id) return cancelCapture();
      key.focus();
      capturing = id;
      updateKeys();
      app.input.beginCapture((code) => {
        capturing = null;
        const bindings = { ...app.profile.data.settings.bindings };
        const conflict = ACTION_ORDER.find((other) => other !== id && bindings[other] === code);
        if (conflict) bindings[conflict] = bindings[id];
        bindings[id] = code;
        app.updateSettings({ bindings });
        updateKeys();
      });
    });
    key.dataset.focusKey = `settings-bind-${id}`;
    key.addEventListener('blur', () => {
      if (capturing === id) cancelCapture();
    });
    keys.set(id, key);
    row.append(ce('span', 'binding-label', ACTION_LABELS[id]), key);
    grid.append(row);
  }
  updateKeys();
  const reset = btn('Reset bindings', 'ghost-btn small-btn', () => {
    app.updateSettings({ bindings: { ...DEFAULT_BINDINGS } });
    updateKeys();
  });
  reset.dataset.focusKey = 'settings-reset-bindings';
  panel.append(
    ce('p', 'card-note', 'Select an action, then press a key. Shared keys swap actions. Arrow keys always move.'),
    grid,
    reset,
  );
}

function renderProfile(app: App, panel: HTMLElement, opts: SettingsOptions): void {
  const profile = app.profile;
  const callsign = ce('input', 'input');
  callsign.type = 'text';
  callsign.maxLength = 16;
  callsign.value = profile.data.settings.callsign;
  callsign.disabled = profile.isReadOnly;
  callsign.addEventListener('change', () => {
    const v = callsign.value.trim().slice(0, 16) || 'PILOT-01';
    callsign.value = v;
    profile.updateSettings({ callsign: v });
    const chip = document.querySelector<HTMLElement>('.topbar span.topbar-chip');
    if (chip) chip.textContent = v.toUpperCase().startsWith('PILOT') ? v : `PILOT ${v}`;
  });
  panel.append(field('Pilot callsign', callsign));
  if (opts.inFlight) {
    panel.append(ce('p', 'card-note', 'Open Settings from Home to export, import or reset your profile.'));
    return;
  }

  // Rebuild the top bar after a profile change without losing the open section.
  function refresh(section: 'profile' | 'developer', focusKey: string): void {
    app.history[app.history.length - 1].param = section;
    app.refresh(focusKey);
  }

  if (!profile.storageAvailable || profile.saveStatus !== 'saved') {
    const warning = profile.preservedRaw
      ? 'This save is unreadable or from a newer version. Export the preserved save before resetting.'
      : profile.isReadOnly
        ? 'Another tab is using this profile. You can still export your save.'
        : 'Changes won’t be saved on this device. Export your profile before leaving.';
    panel.append(ce('p', 'notice-banner warn', warning));
  }

  const exportArea = ce('textarea', 'data-area');
  exportArea.readOnly = true;
  exportArea.placeholder = 'Export your profile to view the save here';
  exportArea.rows = 3;
  const expRow = ce('div', 'btn-row small-row');
  function selectExport(): void {
    exportArea.select();
    app.showToast('Selected — press Ctrl+C', 'cyan', 1500);
  }
  expRow.append(
    btn('Export profile', 'primary-btn small-btn', () => {
      exportArea.value = profile.exportProfile();
      app.showToast('Profile exported', 'mint', 1400);
    }),
    btn('Copy export', 'ghost-btn small-btn', () => {
      if (!exportArea.value) exportArea.value = profile.exportProfile();
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(exportArea.value).then(
          () => app.showToast('Copied to clipboard', 'mint', 1300),
          selectExport,
        );
      } else selectExport();
    }),
    btn('Download JSON', 'ghost-btn small-btn', () => {
      if (!exportArea.value) exportArea.value = profile.exportProfile();
      const blob = new Blob([exportArea.value], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'neon-vanguard-profile.json';
      document.body.append(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }),
  );
  if (profile.preservedRaw) {
    expRow.append(btn('Export preserved raw save', 'ghost-btn small-btn', () => {
      exportArea.value = profile.exportRawPreserved() ?? '';
      app.showToast('Preserved save ready to copy or download', 'amber', 1500);
    }));
  }
  panel.append(field('Export', exportArea), expRow);

  const importArea = ce('textarea', 'data-area');
  importArea.placeholder = 'Paste exported JSON here';
  importArea.rows = 3;
  const importMsg = ce('p', 'card-note warn-text');
  importMsg.setAttribute('role', 'alert');
  const importButton = btn('Import profile', 'ghost-btn small-btn', () => {
    const res = profile.importProfile(importArea.value);
    if (res.ok) {
      app.applyAudioSettings();
      app.showToast('Profile imported', 'mint', 1500);
      refresh('profile', 'settings-data');
    } else {
      importMsg.textContent = res.error ?? 'Import failed';
    }
  });
  importButton.dataset.focusKey = 'settings-data';
  importButton.disabled = profile.isReadOnly;
  importArea.disabled = profile.isReadOnly;
  panel.append(field('Import', importArea), importButton, importMsg);

  const reset = btn('Reset local data', 'ghost-btn danger small-btn', () => {
    app.confirmDialog(
      'Reset all progress, ships, records and settings? Only an exported profile can restore them.',
      () => {
        if (profile.preservedRaw) profile.discardPreservedAndReset();
        else profile.resetProfile();
        app.applyAudioSettings();
        app.showToast('Local profile reset', 'amber', 1500);
        app.home();
      },
      'RESET',
    );
  });
  reset.disabled = profile.readOnlyReason === 'locked';
  panel.append(reset);

  const tools = ce('details', 'settings-developer');
  const summary = ce('summary', '', 'Developer tools');
  summary.tabIndex = 0;
  summary.addEventListener('keydown', (e) => {
    if (e.code === 'Space') e.stopPropagation();
  });
  const unlock = checkbox('Unlock all content for testing', profile.data.settings.unlockAll, (unlockAll) => {
    app.updateSettings({ unlockAll });
    app.showToast(unlockAll ? 'Test unlock on' : 'Test unlock off', unlockAll ? 'mint' : 'amber', 1500);
    refresh('developer', 'settings-unlock-all');
  });
  const input = unlock.querySelector('input')!;
  input.dataset.focusKey = 'settings-unlock-all';
  input.disabled = profile.isReadOnly;
  tools.append(
    summary,
    unlock,
    ce('p', 'card-note', 'Try every ship, refit, specialization, paint, mission, archive entry and Boss Rush. Turning this off clears locked selections but keeps your purchases.'),
  );
  panel.append(tools);
  if (opts.section === 'developer') {
    tools.open = true;
    (input.disabled ? summary : input).dataset.autofocus = '1';
    requestAnimationFrame(() => tools.scrollIntoView({ block: 'nearest' }));
  }
}
