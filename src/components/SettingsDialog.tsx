import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { errorMessage, getCarryForward } from "../api";
import {
  autoUpdateCheckEnabled,
  setAutoUpdateCheckEnabled,
  setWeekStart,
  useWeekStart,
  WEEK_STARTS,
} from "../preferences";
import {
  setSingleKeyShortcutsEnabled,
  SHORTCUT_GROUPS,
  singleKeyShortcutsEnabled,
  type Shortcut,
} from "../shortcuts";
import { getTheme, setTheme, THEMES, type Theme } from "../theme";
import type { CarryForward } from "../types";
import { Modal } from "./Modal";

export type SettingsTab = "general" | "todos" | "shortcuts";

const TABS: { id: SettingsTab; label: string }[] = [
  { id: "general", label: "General" },
  { id: "todos", label: "Todos" },
  { id: "shortcuts", label: "Keyboard Shortcuts" },
];

const CARRY_FORWARD: { id: CarryForward; label: string; help: string }[] = [
  {
    id: "automatic",
    label: "Move to today",
    help: "Unfinished todos from past days move to today when Tarea opens or a new day starts.",
  },
  {
    id: "ask",
    label: "Ask first",
    help: "When Tarea opens or a new day starts, it asks before moving unfinished todos to today.",
  },
  {
    id: "never",
    label: "Leave in place",
    help: "Unfinished todos stay on their day. To bring one to today, choose Move to another day… from its menu.",
  },
];

type SettingsDialogProps = {
  initialTab: SettingsTab;
  library: string | null;
  onChangeFolder: () => Promise<void>;
  onChangeCarryForward: (mode: CarryForward) => Promise<void>;
  onClose: () => void;
};

export function SettingsDialog({
  initialTab,
  library,
  onChangeFolder,
  onChangeCarryForward,
  onClose,
}: SettingsDialogProps) {
  const doneRef = useRef<HTMLButtonElement>(null);
  const [tab, setTab] = useState(initialTab);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [theme, setThemeState] = useState(getTheme);
  const [singleKey, setSingleKey] = useState(singleKeyShortcutsEnabled);

  const weekStart = useWeekStart();
  const [autoUpdate, setAutoUpdate] = useState(autoUpdateCheckEnabled);
  /** Null until it has been read from the settings file. */
  const [carry, setCarry] = useState<CarryForward | null>(null);
  const [carryError, setCarryError] = useState<string | null>(null);
  /** Changes save one after another, so quick clicks can't land out of order. */
  const carrySaves = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    getCarryForward()
      .then((mode) => setCarry((current) => current ?? mode))
      .catch((err) => setCarryError(errorMessage(err)));
  }, []);

  function changeCarry(next: CarryForward) {
    setCarry(next);
    setCarryError(null);
    carrySaves.current = carrySaves.current
      .then(() => onChangeCarryForward(next))
      .catch(async (err) => {
        setCarryError(errorMessage(err));
        setCarry(await getCarryForward().catch(() => null));
      });
  }

  function changeTheme(next: Theme) {
    setThemeState(next);
    setTheme(next);
  }

  async function changeFolder() {
    setBusy(true);
    setError(null);
    try {
      await onChangeFolder();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function reveal() {
    if (!library) return;
    setError(null);
    try {
      await revealItemInDir(library);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const index = TABS.findIndex((item) => item.id === tab);
    let next: (typeof TABS)[number];
    if (event.key === "Home") next = TABS[0];
    else if (event.key === "End") next = TABS[TABS.length - 1];
    else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      const step = event.key === "ArrowLeft" ? -1 : 1;
      next = TABS[(index + step + TABS.length) % TABS.length];
    } else return;
    event.preventDefault();
    setTab(next.id);
    document.getElementById(`settings-tab-${next.id}`)?.focus();
  }

  return (
    <Modal
      title="Settings"
      className="settings-dialog"
      initialFocus={doneRef}
      locked={busy}
      onClose={onClose}
    >
      <div
        className="settings-tabs"
        role="tablist"
        aria-label="Settings sections"
      >
        {TABS.map((item) => (
          <button
            key={item.id}
            id={`settings-tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            aria-controls={tab === item.id ? `settings-panel-${item.id}` : undefined}
            tabIndex={tab === item.id ? 0 : -1}
            className={tab === item.id ? "is-active" : undefined}
            onClick={() => setTab(item.id)}
            onKeyDown={onTabKeyDown}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div
        id={`settings-panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`settings-tab-${tab}`}
        className="settings-panel"
        tabIndex={0}
      >
        {tab === "general" ? (
          <>
            <section className="settings-section">
              <h3 id="settings-appearance">Appearance</h3>
              <div
                className="segmented"
                role="radiogroup"
                aria-labelledby="settings-appearance"
              >
                {THEMES.map((item) => (
                  <label key={item.id}>
                    <input
                      type="radio"
                      name="theme"
                      value={item.id}
                      checked={theme === item.id}
                      onChange={() => changeTheme(item.id)}
                    />
                    {item.label}
                  </label>
                ))}
              </div>
            </section>
            <section className="settings-section">
              <h3 id="settings-week-start">Week starts on</h3>
              <div
                className="segmented"
                role="radiogroup"
                aria-labelledby="settings-week-start"
              >
                {WEEK_STARTS.map((item) => (
                  <label key={item.id}>
                    <input
                      type="radio"
                      name="week-start"
                      value={item.id}
                      checked={weekStart === item.id}
                      onChange={() => setWeekStart(item.id)}
                    />
                    {item.label}
                  </label>
                ))}
              </div>
            </section>
            <section className="settings-section">
              <h3>Updates</h3>
              <label className="settings-check">
                <input
                  type="checkbox"
                  checked={autoUpdate}
                  onChange={(event) => {
                    const enabled = event.currentTarget.checked;
                    setAutoUpdate(enabled);
                    setAutoUpdateCheckEnabled(enabled);
                  }}
                />
                Check for updates when Tarea opens
              </label>
              <p className="settings-help">
                You can also choose Tarea → Check for Updates… at any time.
              </p>
            </section>
          </>
        ) : tab === "todos" ? (
          <>
            <section className="settings-section">
              <h3>Todos folder</h3>
              <p className="settings-path">
                {library ? <code>{library}</code> : "No folder chosen yet."}
              </p>
              <p className="settings-help">
                Tarea uses the <code>Tarea</code> folder inside the folder you
                choose, and creates one if it's missing. Todos already saved stay
                where they are.
              </p>
              {error ? (
                <p
                  className="error"
                  role="alert"
                >
                  {error}
                </p>
              ) : null}
              <div className="settings-row">
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => void changeFolder()}
                >
                  {library ? "Change folder…" : "Choose folder…"}
                </button>
                {library ? (
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy}
                    onClick={() => void reveal()}
                  >
                    Show in Finder
                  </button>
                ) : null}
              </div>
            </section>
            <section className="settings-section">
              <h3 id="settings-carry">Unfinished todos</h3>
              <div
                className="segmented"
                role="radiogroup"
                aria-labelledby="settings-carry"
              >
                {CARRY_FORWARD.map((item) => (
                  <label key={item.id}>
                    <input
                      type="radio"
                      name="carry-forward"
                      value={item.id}
                      checked={carry === item.id}
                      onChange={() => changeCarry(item.id)}
                    />
                    {item.label}
                  </label>
                ))}
              </div>
              <p className="settings-help">
                {CARRY_FORWARD.find((item) => item.id === carry)?.help}
              </p>
              {carryError ? (
                <p
                  className="error"
                  role="alert"
                >
                  {carryError}
                </p>
              ) : null}
            </section>
          </>
        ) : (
          <>
            <label className="settings-check">
              <input
                type="checkbox"
                checked={singleKey}
                onChange={(event) => {
                  const enabled = event.currentTarget.checked;
                  setSingleKey(enabled);
                  setSingleKeyShortcutsEnabled(enabled);
                }}
              />
              Single-key shortcuts (N, T, U, ?)
            </label>
            <p className="settings-help">
              Turn these off if they get in the way of speech input or other
              assistive tools. ⌘N and ⌘/ keep working.
            </p>
          {SHORTCUT_GROUPS.map((group) => (
            <section
              key={group.title}
              className="settings-section"
            >
              <h3>{group.title}</h3>
              <dl className="shortcut-list">
                {group.shortcuts.map((shortcut) => (
                  <div
                    key={shortcut.label}
                    className="shortcut-row"
                  >
                    <dt>{shortcut.label}</dt>
                    <dd>
                      <ShortcutKeys shortcut={shortcut} />
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
          </>
        )}
      </div>

      <div className="modal-actions">
        <button
          ref={doneRef}
          type="button"
          className="primary"
          disabled={busy}
          onClick={onClose}
        >
          Done
        </button>
      </div>
    </Modal>
  );
}

function ShortcutKeys({ shortcut }: { shortcut: Shortcut }) {
  return (
    <>
      {shortcut.combos.map((combo, index) => (
        <span
          key={combo.join("+")}
          className="shortcut-combo"
        >
          {index > 0 ? (
            <span className="shortcut-joiner">{shortcut.joiner ?? "or"}</span>
          ) : null}
          {combo.map((key) => (
            <kbd key={key}>{key}</kbd>
          ))}
        </span>
      ))}
    </>
  );
}
