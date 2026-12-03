'use client';

import { SKIN_IDS, SKIN_LABELS, type SkinId } from '@/lib/skins';

interface SkinSelectorProps {
  value: SkinId;
  onChange: (s: SkinId) => void;
}

export default function SkinSelector({ value, onChange }: SkinSelectorProps) {
  return (
    <div
      role="group"
      aria-label="Skin del juego"
      style={{ display: 'flex', gap: 6 }}
    >
      {SKIN_IDS.map((id) => {
        const active = id === value;
        return (
          <button
            key={id}
            type="button"
            className={active ? 'btn' : 'btn ghost'}
            aria-pressed={active}
            onClick={() => onChange(id)}
          >
            {SKIN_LABELS[id]}
          </button>
        );
      })}
    </div>
  );
}
