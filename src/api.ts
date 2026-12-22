import { invoke } from "@tauri-apps/api/core";
import type {
  CarryForward,
  DaySummary,
  DayTodos,
  PrepareToday,
  Todo,
  TodoPatch,
  UpdateChange,
} from "./types";

export function errorMessage(error: unknown): string {
  if (typeof error === "string" && error.trim()) return error;
  if (error instanceof Error && error.message.trim()) return error.message;
  return "Something went wrong.";
}

export function getLibrary(): Promise<string | null> {
  return invoke("get_library");
}

export function setLibrary(parentPath: string): Promise<string> {
  return invoke("set_library", { parentPath });
}

export function prepareToday(): Promise<PrepareToday> {
  return invoke("prepare_today");
}

/** Carries unfinished todos to today whatever the setting. */
export function carryForwardNow(): Promise<PrepareToday> {
  return invoke("carry_forward_now");
}

export function getCarryForward(): Promise<CarryForward> {
  return invoke("get_carry_forward");
}

export function setCarryForward(mode: CarryForward): Promise<void> {
  return invoke("set_carry_forward", { mode });
}

export function listDays(): Promise<DaySummary[]> {
  return invoke("list_days");
}

export function loadDay(date: string): Promise<DayTodos> {
  return invoke("load_day", { date });
}

export function createTodo(
  date: string,
  title: string,
  project?: string,
): Promise<Todo> {
  const name = project?.trim();
  return invoke("create_todo", { date, title, project: name ? name : null });
}

export function recentProjects(): Promise<string[]> {
  return invoke("recent_projects");
}

export function updateTodo(date: string, id: string, patch: TodoPatch): Promise<Todo> {
  return invoke("update_todo", { date, id, ...patch });
}

export function changeTodoUpdates(
  date: string,
  id: string,
  change: UpdateChange,
): Promise<Todo> {
  switch (change.kind) {
    case "add":
      return invoke("add_todo_update", { date, id, text: change.text });
    case "edit":
      return invoke("edit_todo_update", {
        date,
        id,
        index: change.index,
        at: change.at,
        text: change.text,
      });
    case "delete":
      return invoke("delete_todo_update", {
        date,
        id,
        index: change.index,
        at: change.at,
      });
  }
}

export function saveNote(date: string, note: string): Promise<string> {
  return invoke("save_note", { date, note });
}

export function deleteTodo(date: string, id: string): Promise<void> {
  return invoke("delete_todo", { date, id });
}

/** Saves the day's order; `ids` lists its todos top to bottom. */
export function reorderTodos(date: string, ids: string[]): Promise<Todo[]> {
  return invoke("reorder_todos", { date, ids });
}

export function moveTodo(id: string, fromDate: string, toDate: string): Promise<Todo> {
  return invoke("move_todo", { id, fromDate, toDate });
}
