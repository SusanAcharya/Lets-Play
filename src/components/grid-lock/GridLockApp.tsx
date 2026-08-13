"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { HowToPlay } from "@/components/grid-lock/HowToPlay";
import { GameScreen } from "@/components/grid-lock/GameScreen";
import {
  CharacterEmber,
  CharacterGlacier,
  SharedPawn,
} from "@/components/grid-lock/Pieces";
import { createRoom, fetchRoom, joinRoom, movePawn } from "@/lib/gridlock/api";
import {
  clearSession,
  loadSession,
  saveSession,
  type StoredSession,
} from "@/lib/gridlock/session";
import { playSfx, unlockAudio } from "@/lib/gridlock/sfx";
import type { Cell, GridLockRoom } from "@/lib/gridlock/types";
import {
  ensureAnonymousSession,
  getSupabase,
} from "@/lib/supabase/client";

type View = "boot" | "lobby" | "waiting" | "playing";

export function GridLockApp() {
  const [view, setView] = useState<View>("boot");
  const [username, setUsername] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [session, setSession] = useState<StoredSession | null>(null);
  const [room, setRoom] = useState<GridLockRoom | null>(null);
  const [selected, setSelected] = useState<Cell | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [help, setHelp] = useState(false);
  const [copied, setCopied] = useState(false);

  const applyRoom = useCallback((next: GridLockRoom) => {
    setRoom(next);
    setSelected(null);
    setView(next.status === "WAITING" ? "waiting" : "playing");
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      try {
        const user = await ensureAnonymousSession();
        if (cancelled) return;
        const stored = loadSession();
        if (!stored) {
          setView("lobby");
          return;
        }
        if (stored.player_id !== user.id) {
          clearSession();
          setView("lobby");
          return;
        }
        const existing = await fetchRoom(stored.room_id);
        if (cancelled) return;
        if (!existing) {
          clearSession();
          setView("lobby");
          return;
        }
        setSession(stored);
        setUsername(stored.username);
        applyRoom(existing);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not connect");
          setView("lobby");
        }
      }
    }

    void boot();
    return () => {
      cancelled = true;
    };
  }, [applyRoom]);

  const roomId = room?.id;

  useEffect(() => {
    if (!roomId) return;
    const supabase = getSupabase();
    const channel = supabase
      .channel(`gridlock:${roomId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "gridlock_rooms",
          filter: `id=eq.${roomId}`,
        },
        (payload) => {
          const next = payload.new as GridLockRoom | undefined;
          if (next?.id) {
            applyRoom(next);
          }
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [roomId, applyRoom]);

  async function onCreate() {
    void unlockAudio();
    setBusy(true);
    setError(null);
    try {
      const user = await ensureAnonymousSession();
      const created = await createRoom(username);
      const nextSession: StoredSession = {
        player_id: user.id,
        username: created.player_1_username,
        room_code: created.code,
        role: "player_1",
        room_id: created.id,
      };
      saveSession(nextSession);
      setSession(nextSession);
      playSfx("join");
      applyRoom(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create room");
    } finally {
      setBusy(false);
    }
  }

  async function onJoin() {
    void unlockAudio();
    setBusy(true);
    setError(null);
    try {
      const user = await ensureAnonymousSession();
      const joined = await joinRoom(joinCode, username);
      const nextSession: StoredSession = {
        player_id: user.id,
        username: joined.player_2_username ?? username,
        room_code: joined.code,
        role: "player_2",
        room_id: joined.id,
      };
      saveSession(nextSession);
      setSession(nextSession);
      playSfx("join");
      applyRoom(joined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join room");
    } finally {
      setBusy(false);
    }
  }

  async function onConfirm() {
    if (!room || !selected || !session) return;
    setBusy(true);
    setError(null);
    try {
      const next = await movePawn(room.id, selected.r, selected.c);
      applyRoom(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Move failed");
    } finally {
      setBusy(false);
    }
  }

  function leave() {
    clearSession();
    setSession(null);
    setRoom(null);
    setSelected(null);
    setJoinCode("");
    setView("lobby");
  }

  async function copyCode() {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      setCopied(false);
    }
  }

  const ready = useMemo(
    () => username.trim().length > 0 && username.trim().length <= 16,
    [username],
  );

  if (view === "boot") {
    return (
      <div className="grid min-h-dvh place-items-center px-6 text-center">
        <div>
          <div className="mx-auto">
            <SharedPawn size={56} />
          </div>
          <p className="font-display mt-4 text-xl text-white">Locking the grid…</p>
          <p className="mt-1 text-sm text-slate-300/60">Connecting to your match</p>
        </div>
      </div>
    );
  }

  if (view === "playing" && room && session) {
    return (
      <GameScreen
        room={room}
        role={session.role}
        selected={selected}
        busy={busy}
        copied={copied}
        error={error}
        onSelect={setSelected}
        onConfirm={() => void onConfirm()}
        onCopy={() => void copyCode()}
        onLeave={leave}
        onPlayAgain={leave}
      />
    );
  }

  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-8 pt-[max(1rem,env(safe-area-inset-top))]">
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-sm text-slate-200/80"
        >
          ← Let&apos;s Play
        </Link>
        <button
          type="button"
          onClick={() => setHelp(true)}
          className="text-sm font-medium text-sky-200"
        >
          How to play
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mt-8"
      >
        <div className="mb-5 flex items-end gap-3">
          <CharacterEmber size={48} />
          <SharedPawn size={42} />
          <CharacterGlacier size={48} />
        </div>
        <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-sky-200/80">
          Two-player · realtime
        </p>
        <h1 className="font-display mt-2 text-4xl leading-none text-white">
          Grid Lock
        </h1>
        <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-200/75">
          Command the Lockwalker on a 6×6 grid. Burn tiles behind you. Trap your
          rival with nowhere left to move.
        </p>
      </motion.div>

      <AnimatePresence mode="wait">
        {view === "waiting" && room ? (
          <motion.div
            key="waiting"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mt-10 overflow-hidden rounded-[1.75rem] border border-white/15 bg-gradient-to-b from-white/12 to-white/5 p-6 text-center shadow-2xl shadow-black/30 backdrop-blur"
          >
            <div className="mx-auto flex justify-center">
              <CharacterEmber size={52} />
            </div>
            <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.22em] text-sky-200">
              Waiting for Glacier
            </p>
            <p className="font-display mt-5 text-5xl tracking-[0.18em] text-white">
              {room.code}
            </p>
            <button
              type="button"
              onClick={() => {
                playSfx("copy");
                void copyCode();
              }}
              className="mt-5 rounded-full bg-amber-300 px-5 py-2.5 text-sm font-bold text-amber-950"
            >
              {copied ? "Copied!" : "Copy room code"}
            </button>
            <p className="mt-5 text-sm leading-relaxed text-white/70">
              Share this code. The match starts the moment they join.
            </p>
            <div className="mt-6 flex justify-center gap-1.5">
              {[0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  className="h-2 w-2 rounded-full bg-sky-300"
                  animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }}
                  transition={{
                    duration: 1.1,
                    repeat: Infinity,
                    delay: i * 0.18,
                  }}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={leave}
              className="mt-6 text-sm text-white/45"
            >
              Cancel room
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="lobby"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mt-8 space-y-4"
          >
            <label className="block">
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/55">
                Username
              </span>
              <input
                value={username}
                maxLength={16}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="Your name"
                className="mt-2 w-full rounded-2xl border border-white/15 bg-black/25 px-4 py-3.5 text-white outline-none transition placeholder:text-white/30 focus:border-sky-300/50 focus:ring-2 focus:ring-sky-300/20"
              />
            </label>

            <button
              type="button"
              disabled={!ready || busy}
              onClick={() => void onCreate()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-300 py-3.5 text-sm font-bold text-amber-950 shadow-lg shadow-amber-900/20 disabled:opacity-40"
            >
              <CharacterEmber size={28} bounce={false} />
              {busy ? "Creating..." : "Create room · Ember"}
            </button>

            <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.22em] text-white/35">
              <span className="h-px flex-1 bg-white/15" />
              or join
              <span className="h-px flex-1 bg-white/15" />
            </div>

            <input
              value={joinCode}
              maxLength={6}
              onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
              placeholder="ROOM CODE"
              className="w-full rounded-2xl border border-white/15 bg-black/25 px-4 py-3.5 text-center text-lg tracking-[0.35em] text-white outline-none placeholder:tracking-[0.12em] placeholder:text-white/30 focus:border-sky-300/40 focus:ring-2 focus:ring-sky-300/15"
            />
            <button
              type="button"
              disabled={!ready || joinCode.trim().length !== 6 || busy}
              onClick={() => void onJoin()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-sky-200/35 bg-sky-400/10 py-3.5 text-sm font-bold text-sky-100 disabled:opacity-40"
            >
              <CharacterGlacier size={28} bounce={false} />
              Join room · Glacier
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {error ? <p className="mt-4 text-sm text-orange-300">{error}</p> : null}
      <HowToPlay open={help} onClose={() => setHelp(false)} />
    </div>
  );
}
