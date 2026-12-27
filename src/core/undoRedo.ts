export interface UndoRedoState<T> {
  past: T[];
  present: T;
  future: T[];
  maxDepth: number;
}

export function createUndoRedo<T>(initial: T, maxDepth = 40): UndoRedoState<T> {
  return {
    past: [],
    present: initial,
    future: [],
    maxDepth,
  };
}

export function pushUndoState<T>(state: UndoRedoState<T>, next: T): UndoRedoState<T> {
  if (Object.is(state.present, next)) return state;
  const past = [...state.past, state.present];
  if (past.length > state.maxDepth) {
    past.shift();
  }
  return {
    ...state,
    past,
    present: next,
    future: [],
  };
}

export function undoState<T>(state: UndoRedoState<T>): UndoRedoState<T> {
  if (state.past.length === 0) return state;
  const prev = state.past[state.past.length - 1];
  return {
    ...state,
    past: state.past.slice(0, -1),
    present: prev,
    future: [state.present, ...state.future].slice(0, state.maxDepth),
  };
}

export function redoState<T>(state: UndoRedoState<T>): UndoRedoState<T> {
  if (state.future.length === 0) return state;
  const next = state.future[0];
  return {
    ...state,
    past: [...state.past, state.present].slice(-state.maxDepth),
    present: next,
    future: state.future.slice(1),
  };
}
