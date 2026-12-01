'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useState, useCallback } from 'react';
import { useUser } from '@/app/context/UserContext';
import { createClient } from '@/lib/supabase/client';

const ArkanoidGame = dynamic(() => import('@/components/games/ArkanoidGame'), {
  ssr: false,
});

const GAME_ID = 'arkanoid';

export default function ArkanoidPlay() {
  const { user } = useUser();

  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [name, setName] = useState(user ?? 'INVITADO');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [gameKey, setGameKey] = useState(0);

  const handleScoreChange = useCallback((s: number) => setScore(s), []);
  const handleLivesChange = useCallback((l: number) => setLives(l), []);
  const handleLevelChange = useCallback((l: number) => setLevel(l), []);
  // Opens the game-over modal, pre-filling the name from localStorage
  const openGameOver = useCallback(() => {
    const stored = localStorage.getItem('av_player_name');
    if (stored) setName(stored);
    setOver(true);
  }, []);
  const handleGameOver = useCallback(
    (finalScore: number) => {
      setScore(finalScore);
      openGameOver();
    },
    [openGameOver],
  );

  async function saveScore() {
    if (saving || saved) return;
    setSaving(true);
    setSaveError(false);
    localStorage.setItem('av_player_name', name);
    const supabase = createClient();
    const { error } = await supabase.from('scores').insert({
      game_id: GAME_ID,
      player_name: name,
      score,
      user_id: null,
    });
    setSaving(false);
    if (error) setSaveError(true);
    else setSaved(true);
  }

  function restart() {
    setScore(0);
    setLives(3);
    setLevel(1);
    setPaused(false);
    setOver(false);
    setSaving(false);
    setSaved(false);
    setSaveError(false);
    setName(user ?? 'INVITADO');
    setGameKey((k) => k + 1);
  }

  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v" style={{ color: 'var(--ink)' }}>
              {name}
            </div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{score.toLocaleString('es-ES')}</div>
          </div>
          <div className="hud-stat lives">
            <div className="l">Vidas</div>
            <div className="v">
              {'♥ '.repeat(Math.max(0, lives)).trim() || '—'}
            </div>
          </div>
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(level).padStart(2, '0')}</div>
          </div>
        </div>
        <div className="hud-actions">
          <button className="btn yellow" onClick={() => setPaused((p) => !p)}>
            {paused ? 'REANUDAR' : 'PAUSA'}
          </button>
          <button className="btn magenta" onClick={openGameOver}>
            FIN
          </button>
          <Link href="/games/arkanoid" className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          <ArkanoidGame
            key={gameKey}
            paused={paused || over}
            onScoreChange={handleScoreChange}
            onLivesChange={handleLivesChange}
            onLevelChange={handleLevelChange}
            onGameOver={handleGameOver}
          />
          {paused && (
            <div
              className="crt-content"
              style={{ background: 'rgba(0,0,0,0.6)', zIndex: 5 }}
            >
              <div>
                <div className="pixel neon-yellow" style={{ fontSize: 22 }}>
                  EN PAUSA
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 11,
                    color: 'var(--ink-dim)',
                    marginTop: 10,
                    letterSpacing: '0.16em',
                  }}
                >
                  PULSA REANUDAR PARA CONTINUAR
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>ARKANOID · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>

      {over && (
        <div className="modal-bd">
          <div className="modal">
            <h2>FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{score.toLocaleString('es-ES')}</div>
            {!saved ? (
              <>
                <div className="input-row">
                  <input
                    value={name}
                    onChange={(e) =>
                      setName(e.target.value.toUpperCase().slice(0, 10))
                    }
                    placeholder="TUS INICIALES"
                  />
                  <button
                    className="btn yellow"
                    disabled={saving}
                    onClick={saveScore}
                  >
                    {saving
                      ? 'GUARDANDO…'
                      : saveError
                        ? 'REINTENTAR'
                        : 'GUARDAR PUNTUACIÓN'}
                  </button>
                </div>
                {saveError && (
                  <div
                    className="mono"
                    style={{
                      fontSize: 11,
                      color: 'var(--magenta)',
                      marginTop: 8,
                      letterSpacing: '0.12em',
                    }}
                  >
                    ▸ NO SE PUDO GUARDAR. INTÉNTALO DE NUEVO_
                  </div>
                )}
              </>
            ) : (
              <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
            )}
            <div className="actions">
              <button className="btn" onClick={restart}>
                JUGAR DE NUEVO
              </button>
              <Link href="/games" className="btn magenta">
                VOLVER AL VAULT
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
