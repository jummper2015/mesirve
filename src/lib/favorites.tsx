"use client";

import { useCallback, useSyncExternalStore } from "react";

const STORAGE_KEY = "mesirve.favorites.v1";

type FavoritesState = { ids: string[]; ready: boolean };

const SERVER_STATE: FavoritesState = { ids: [], ready: false };

const listeners = new Set<() => void>();
let hydrated = false;
let state: FavoritesState = SERVER_STATE;

function sanitize(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  const ids = value.filter(
    (entry): entry is string => typeof entry === "string" && entry.length > 0,
  );
  return [...new Set(ids)];
}

function loadIds(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? sanitize(JSON.parse(raw)) : [];
  } catch {
    // Almacenamiento bloqueado o dato corrupto: se empieza vacío.
    return [];
  }
}

function persist(ids: string[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Modo privado o cuota llena: los favoritos siguen en memoria.
  }
}

function getSnapshot(): FavoritesState {
  if (!hydrated) {
    hydrated = true;
    state = { ids: loadIds(), ready: true };
  }
  return state;
}

function getServerSnapshot(): FavoritesState {
  return SERVER_STATE;
}

function subscribe(onChange: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key !== STORAGE_KEY) return;
    hydrated = true;
    state = { ids: loadIds(), ready: true };
    listeners.forEach((listener) => listener());
  }

  listeners.add(onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function update(updater: (ids: string[]) => string[]) {
  const ids = updater(getSnapshot().ids);
  state = { ids, ready: true };
  persist(ids);
  listeners.forEach((listener) => listener());
}

/** Reemplaza los favoritos locales tras sincronizar con la cuenta. */
export function setFavoriteIds(ids: string[]) {
  update(() => sanitize(ids));
}

/**
 * Favoritos del dispositivo. La cuenta los sincroniza al iniciar sesión, pero
 * el corazón sigue funcionando sin conexión y sin bloquear la interacción.
 */
export function useFavorites() {
  const { ids, ready } = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  const toggle = useCallback((id: string) => {
    update((previous) =>
      previous.includes(id)
        ? previous.filter((entry) => entry !== id)
        : [...previous, id],
    );
  }, []);

  const clear = useCallback(() => update(() => []), []);

  return {
    ids,
    ready,
    count: ids.length,
    has: (id: string) => ids.includes(id),
    toggle,
    clear,
  };
}
