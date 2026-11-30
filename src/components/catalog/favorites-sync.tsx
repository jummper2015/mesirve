"use client";

import { useEffect, useRef } from "react";
import {
  getFavoriteIds,
  saveFavoriteIds,
} from "@/app/actions/favorites";
import { setFavoriteIds, useFavorites } from "@/lib/favorites";

/**
 * Sincroniza los favoritos del dispositivo con la cuenta:
 * 1. Al entrar, une lo local con lo remoto.
 * 2. Después, cada cambio local se refleja en la cuenta.
 */
export function FavoritesSync() {
  const { ids, ready } = useFavorites();
  const initialized = useRef(false);

  useEffect(() => {
    if (!ready || initialized.current) return;
    initialized.current = true;

    let cancelled = false;

    void (async () => {
      try {
        const remote = await getFavoriteIds();
        if (cancelled) return;
        const merged = [...new Set([...ids, ...remote])];
        setFavoriteIds(merged);
        await saveFavoriteIds(merged);
      } catch {
        // La cuenta es una mejora: si falla, los favoritos locales siguen.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [ids, ready]);

  useEffect(() => {
    if (!ready || !initialized.current) return;

    const timer = window.setTimeout(() => {
      void saveFavoriteIds(ids).catch(() => {
        // Sin conexión: el siguiente cambio o inicio de sesión reintenta.
      });
    }, 500);

    return () => window.clearTimeout(timer);
  }, [ids, ready]);

  return null;
}
