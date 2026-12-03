import { useCallback, useEffect, useState } from 'react';

export type SkinId = 'classic' | 'neon' | 'retro';

export const SKIN_IDS: readonly SkinId[] = ['classic', 'neon', 'retro'];

export const DEFAULT_SKIN: SkinId = 'classic';

export const SKIN_LABELS: Record<SkinId, string> = {
  classic: 'CLÁSICO',
  neon: 'NEÓN',
  retro: 'RETRO',
};

export const skinStorageKey = (gameId: string) => `av_skin_${gameId}`;

function isSkinId(value: string | null): value is SkinId {
  return value !== null && (SKIN_IDS as readonly string[]).includes(value);
}

/**
 * Skin seleccionado para un juego. Arranca siempre en DEFAULT_SKIN y lee
 * localStorage solo tras montar, para evitar desajustes de hidratación.
 */
export function useGameSkin(gameId: string): [SkinId, (s: SkinId) => void] {
  const [skin, setSkinState] = useState<SkinId>(DEFAULT_SKIN);

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(skinStorageKey(gameId));
    } catch {
      stored = null;
    }
    // Leer localStorage tras montar es intencionado (SSR/hidratación), ver contrato de skins.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSkinState(isSkinId(stored) ? stored : DEFAULT_SKIN);
  }, [gameId]);

  const setSkin = useCallback(
    (s: SkinId) => {
      setSkinState(s);
      try {
        localStorage.setItem(skinStorageKey(gameId), s);
      } catch {
        // localStorage no disponible (modo privado): se mantiene solo en memoria
      }
    },
    [gameId],
  );

  return [skin, setSkin];
}
