import { listen } from "@tauri-apps/api/event";
import { dirname } from "@tauri-apps/api/path";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open } from "@tauri-apps/plugin-dialog";
import { relaunch } from "@tauri-apps/plugin-process";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { Settings } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  createTodo,
  deleteTodo,
  errorMessage,
  getLibrary,
  listDays,
  loadDay,
  moveTodo,
  prepareToday,
  recentProjects,
  reorderTodos,
  saveNote,
  setLibrary,
  updateTodo,
  changeTodoUpdates,
} from "./api";
import "./App.css";
import { DaySidebar } from "./components/DaySidebar";
import {
  SettingsDialog,
  type SettingsTab,
} from "./components/SettingsDialog";
import { SetupScreen } from "./components/SetupScreen";
import { TitleBar } from "./components/TitleBar";
import { TodoPane } from "./components/TodoPane";
import {
  addDays,
  addMonths,
  cursorFromISO,
  formatLong,
  todayISO,
  type MonthCursor,
} from "./dates";
import {
  focusFirstTodo,
  isTyping,
  singleKeyShortcutsEnabled,
} from "./shortcuts";
import type { DaySummary, Todo, TodoPatch, UpdateChange } from "./types";

function App() {
  const [library, setLibraryPath] = useState<string | null | undefined>(
    undefined,
  );
  const [today, setToday] = useState(todayISO);
  const [selected, setSelected] = useState(todayISO);
  const [cursor, setCursor] = useState<MonthCursor>(() =>
    cursorFromISO(todayISO()),
  );
  const [days, setDays] = useState<DaySummary[]>([]);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [note, setNote] = useState("");
  const [projects, setProjects] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [carried, setCarried] = useState(0);
  const [booting, setBooting] = useState(true);
  const [settingsTab, setSettingsTab] = useState<SettingsTab | null>(null);
  const [focusAddRequest, setFocusAddRequest] = useState(0);
  const [announcement, setAnnouncement] = useState({ text: "", id: 0 });
  const todayRef = useRef(today);
  const selectedRef = useRef(selected);
  const request = useRef(0);
  const shownProblems = useRef("");
  /** Saves still being written, which closing the window waits for. */
  const pendingSaves = useRef(new Set<Promise<unknown>>());
  const [release, setRelease] = useState<Update | null>(null);
  const [updateNotice, setUpdateNotice] = useState<string | null>(null);
  todayRef.current = today;
  selectedRef.current = selected;

  /** Reads a short message out to screen readers. */
  const announce = useCallback((text: string) => {
    setAnnouncement((current) => ({ text, id: current.id + 1 }));
  }, []);

  // Shows file problems from the backend once, rather than on every reload.
  const reportProblems = useCallback((...lists: string[][]) => {
    const message = [...new Set(lists.flat())].join("\n");
    if (message === shownProblems.current) return;
    shownProblems.current = message;
    if (message) setError(message);
  }, []);

  /**
   * Reloads the days list and `day`. `rollover` also carries unfinished todos forward, which reads
   * every past day, so it runs only when the date may have changed rather than on every edit.
   */
  const reload = useCallback(async (day: string, rollover = false) => {
    const token = ++request.current;
    let problems: string[] = [];
    if (rollover) {
      const prepared = await prepareToday();
      if (prepared.moved > 0) setCarried(prepared.moved);
      if (request.current !== token) return prepared.today;
      setToday(prepared.today);
      todayRef.current = prepared.today;
      problems = prepared.problems;
    }
    const [nextDays, items, recent] = await Promise.all([
      listDays(),
      loadDay(day),
      recentProjects(),
    ]);
    if (request.current !== token) return todayRef.current;
    setDays(nextDays);
    setProjects(recent);
    if (selectedRef.current === day) {
      setTodos(items.todos);
      setNote(items.note);
    }
    reportProblems(problems, items.problems);
    return todayRef.current;
  }, [reportProblems]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const path = await getLibrary();
        if (cancelled) return;
        if (!path) {
          setLibraryPath(null);
          return;
        }
        setLibraryPath(path);
        const prepared = await prepareToday();
        if (cancelled) return;
        if (prepared.moved > 0) setCarried(prepared.moved);
        setToday(prepared.today);
        todayRef.current = prepared.today;
        setSelected(prepared.today);
        selectedRef.current = prepared.today;
        setCursor(cursorFromISO(prepared.today));
        const [nextDays, items, recent] = await Promise.all([
          listDays(),
          loadDay(prepared.today),
          recentProjects(),
        ]);
        if (cancelled) return;
        setDays(nextDays);
        setTodos(items.todos);
        setNote(items.note);
        setProjects(recent);
        reportProblems(prepared.problems, items.problems);
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      } finally {
        if (!cancelled) setBooting(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reportProblems]);

  useEffect(() => {
    if (!library) return;
    const refresh = (rollover: boolean) => {
      void reload(selectedRef.current, rollover).catch((err) =>
        setError(errorMessage(err)),
      );
    };
    const dateChanged = () => todayISO() !== todayRef.current;
    const tick = () => {
      if (dateChanged()) refresh(true);
    };
    const onFocus = () => refresh(dateChanged());
    const id = window.setInterval(tick, 30_000);
    // Coming back to the window picks up edits made in other apps or by sync.
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, [library, reload]);

  // Closing (including ⌘Q, which closes the window) first blurs the field being edited so it
  // commits, then waits for every save to land.
  useEffect(() => {
    const appWindow = getCurrentWindow();
    let closing = false;
    const stop = appWindow.onCloseRequested(async (event) => {
      if (closing) return;
      event.preventDefault();
      closing = true;
      await flushSaves();
      await appWindow.destroy();
    });
    return () => {
      void stop.then((unlisten) => unlisten());
    };
  }, []);

  /** Commits the field being edited and waits for every save to land. */
  async function flushSaves() {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    // Lets the blur's commit start its save before waiting.
    await new Promise((resolve) => setTimeout(resolve, 0));
    await Promise.allSettled([...pendingSaves.current]);
  }

  /** Looks for a newer release. Only a check the user asked for reports "up to date" or errors. */
  const checkForUpdate = useCallback(async (manual: boolean) => {
    try {
      const found = await check();
      if (found) {
        setRelease(found);
        setUpdateNotice(`Tarea ${found.version} is available.`);
      } else if (manual) {
        setUpdateNotice("Tarea is up to date.");
      }
    } catch (err) {
      if (manual) {
        setUpdateNotice(`Couldn't check for updates. ${errorMessage(err)}`);
      }
    }
  }, []);

  useEffect(() => {
    if (import.meta.env.PROD) void checkForUpdate(false);
  }, [checkForUpdate]);

  async function installUpdate() {
    if (!release) return;
    setRelease(null);
    setUpdateNotice(`Downloading Tarea ${release.version}…`);
    try {
      await release.downloadAndInstall();
      await flushSaves();
      await relaunch();
    } catch (err) {
      setUpdateNotice(`The update didn't install. ${errorMessage(err)}`);
    }
  }

  /** Tracks a save so closing the window waits for it. */
  function track<T>(save: Promise<T>): Promise<T> {
    pendingSaves.current.add(save);
    void save
      .catch(() => undefined)
      .finally(() => pendingSaves.current.delete(save));
    return save;
  }

  useEffect(() => {
    const listeners = [
      listen("open-settings", () => setSettingsTab("general")),
      listen("open-shortcuts", () => setSettingsTab("shortcuts")),
      listen("check-updates", () => void checkForUpdate(true)),
    ];
    return () => {
      for (const listener of listeners) void listener.then((stop) => stop());
    };
  }, [checkForUpdate]);

  // Shortcuts that work anywhere outside a text field. Row-level keys live in TodoItem, which
  // marks the events it handles, so they never reach here twice.
  const onGlobalKey = useRef<(event: KeyboardEvent) => void>(() => undefined);
  onGlobalKey.current = (event) => {
    if (!library || event.defaultPrevented || isTyping(event.target)) return;
    if (document.querySelector("dialog[open], .menu, .project-editor")) return;
    const key = event.key.toLowerCase();
    if (event.ctrlKey || event.altKey) return;
    if (event.metaKey) {
      if (key === "n" && !event.shiftKey) {
        event.preventDefault();
        startNewTodo();
      }
      return;
    }
    const singleKey = singleKeyShortcutsEnabled();
    if (key === "?" && singleKey) {
      event.preventDefault();
      setSettingsTab("shortcuts");
      return;
    }
    if (key === "arrowleft" || key === "arrowright") {
      event.preventDefault();
      const step = event.shiftKey ? 7 : 1;
      const day = addDays(
        selectedRef.current,
        key === "arrowleft" ? -step : step,
      );
      announce(formatLong(day));
      void selectDay(day);
      return;
    }
    if (event.shiftKey) return;
    if (key === "n" && singleKey) {
      event.preventDefault();
      startNewTodo();
    } else if (key === "t" && singleKey) {
      event.preventDefault();
      announce(formatLong(todayRef.current));
      void selectDay(todayRef.current);
    } else if (key === "arrowdown" && focusFirstTodo()) {
      event.preventDefault();
    }
  };

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onGlobalKey.current(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  /** Focuses the add field, jumping to today first when the selected day is in the past. */
  function startNewTodo() {
    if (selectedRef.current < todayRef.current) {
      void selectDay(todayRef.current);
    }
    setFocusAddRequest((count) => count + 1);
  }

  async function selectDay(iso: string) {
    const token = ++request.current;
    setSelected(iso);
    selectedRef.current = iso;
    setCursor((current) => {
      const next = cursorFromISO(iso);
      return current.year === next.year && current.month === next.month
        ? current
        : next;
    });
    setError(null);
    try {
      const items = await loadDay(iso);
      if (request.current !== token) return;
      setTodos(items.todos);
      setNote(items.note);
      reportProblems(items.problems);
    } catch (err) {
      if (request.current === token) setError(errorMessage(err));
    }
  }

  /** Asks for a folder and switches to it. Throws if the switch fails; does nothing if cancelled. */
  async function pickLibrary() {
    const picked = await open({
      directory: true,
      multiple: false,
      title: "Choose where to keep your todos",
      canCreateDirectories: true,
      defaultPath: library ? await dirname(library) : undefined,
    });
    if (picked == null) return;
    const path = await setLibrary(picked);
    setLibraryPath(path);
    setError(null);
    shownProblems.current = "";
    const preparedDay = await reload(todayISO(), true);
    setSelected(preparedDay);
    selectedRef.current = preparedDay;
    setCursor(cursorFromISO(preparedDay));
    const items = await loadDay(preparedDay);
    setTodos(items.todos);
    setNote(items.note);
  }

  async function chooseFolder() {
    setError(null);
    try {
      await pickLibrary();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function create(title: string) {
    const day = selectedRef.current;
    try {
      await track(createTodo(day, title));
      await reload(day);
      announce(`Added ${title}`);
    } catch (err) {
      setError(errorMessage(err));
      throw err;
    }
  }

  async function update(id: string, patch: TodoPatch) {
    const day = selectedRef.current;
    try {
      await track(updateTodo(day, id, patch));
      await reload(day);
    } catch (err) {
      setError(errorMessage(err));
      throw err;
    }
  }

  async function changeUpdates(id: string, change: UpdateChange) {
    const day = selectedRef.current;
    try {
      await track(changeTodoUpdates(day, id, change));
      await reload(day);
    } catch (err) {
      setError(errorMessage(err));
      throw err;
    }
  }

  async function updateNote(next: string) {
    const day = selectedRef.current;
    try {
      await track(saveNote(day, next));
      await reload(day);
    } catch (err) {
      setError(errorMessage(err));
      throw err;
    }
  }

  async function remove(id: string) {
    const day = selectedRef.current;
    const title = todos.find((todo) => todo.id === id)?.title;
    try {
      await deleteTodo(day, id);
      await reload(day);
      if (title) announce(`Moved ${title} to the Trash`);
    } catch (err) {
      setError(errorMessage(err));
      throw err;
    }
  }

  async function move(id: string, toDate: string) {
    const day = selectedRef.current;
    const title = todos.find((todo) => todo.id === id)?.title;
    try {
      await moveTodo(id, day, toDate);
      await reload(day);
      if (title) announce(`Moved ${title} to ${formatLong(toDate)}`);
    } catch (err) {
      setError(errorMessage(err));
      throw err;
    }
  }

  async function reorder(ids: string[]) {
    const day = selectedRef.current;
    // Drop any reload already in flight so it can't briefly put back the old order.
    request.current++;
    const rank = new Map(ids.map((id, index) => [id, index]));
    setTodos((current) =>
      [...current].sort(
        (a, b) =>
          (rank.get(a.id) ?? ids.length) - (rank.get(b.id) ?? ids.length),
      ),
    );
    try {
      await track(reorderTodos(day, ids));
      await reload(day);
    } catch (err) {
      setError(errorMessage(err));
      void reload(day).catch(() => undefined);
    }
  }

  const settingsButton = (
    <button
      type="button"
      className="titlebar-icon"
      aria-label="Settings"
      title="Settings"
      onClick={() => setSettingsTab("general")}
    >
      <Settings
        size={16}
        aria-hidden="true"
      />
    </button>
  );

  if (booting) {
    return (
      <div className="frame">
        <TitleBar />
        <main
          className="setup"
          aria-busy="true"
        >
          <p
            className="kicker"
            role="status"
          >
            Loading…
          </p>
        </main>
      </div>
    );
  }

  if (!library) {
    return (
      <div className="frame">
        <TitleBar actions={settingsButton} />
        <SetupScreen
          error={error}
          onChoose={() => void chooseFolder()}
        />
        {settingsTab ? (
          <SettingsDialog
            initialTab={settingsTab}
            library={library ?? null}
            onChangeFolder={pickLibrary}
            onClose={() => setSettingsTab(null)}
          />
        ) : null}
      </div>
    );
  }

  return (
    <div className="frame">
      <TitleBar actions={settingsButton} />
      <main className="app">
        <TodoPane
          selected={selected}
          today={today}
          todos={todos}
          note={note}
          recentProjects={projects}
          days={days}
          error={error}
          onDismissError={() => setError(null)}
          carried={carried}
          onDismissCarried={() => setCarried(0)}
          updateNotice={updateNotice}
          canInstallUpdate={release !== null}
          onInstallUpdate={() => void installUpdate()}
          onDismissUpdate={() => setUpdateNotice(null)}
          onShowToday={() => void selectDay(today)}
          onCreate={create}
          onUpdate={update}
          onChangeUpdates={changeUpdates}
          onMove={move}
          onReorder={reorder}
          onDelete={remove}
          onSaveNote={updateNote}
          focusAddRequest={focusAddRequest}
        />
        <DaySidebar
          selected={selected}
          today={today}
          cursor={cursor}
          days={days}
          onShiftDay={(delta) => void selectDay(addDays(selected, delta))}
          onShiftMonth={(delta) =>
            setCursor((current) =>
              addMonths(current.year, current.month, delta),
            )
          }
          onSelect={(iso) => void selectDay(iso)}
        />
      </main>
      <div
        className="visually-hidden"
        role="status"
      >
        <span key={announcement.id}>{announcement.text}</span>
      </div>
      {settingsTab ? (
        <SettingsDialog
          initialTab={settingsTab}
          library={library ?? null}
          onChangeFolder={pickLibrary}
          onClose={() => setSettingsTab(null)}
        />
      ) : null}
    </div>
  );
}

export default App;
