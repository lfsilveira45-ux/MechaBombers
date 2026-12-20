/**
 * MechaBombers - Story Mode Equivalent Item Trading Modal
 * Enforces strict N:N equivalence (never donations):
 * Giving 1 item requires receiving 1 item; giving 2 requires receiving 2, etc.
 */

import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Check, Minus, Plus, ShieldAlert, X } from 'lucide-react';
import { CHARACTERS } from '../../game/constants';
import type { GameState } from '../../game/engine/types';
import {
  TRADABLE_ITEMS,
  executeEquivalentTrade,
  getPlayerTradableCounts,
  validateEquivalentTrade,
  type TradableItemId,
} from '../../game/story/storyTrade';
import { hudSnapshotStore } from '../../game/hud/hudSnapshotStore';
import { uiAudio } from '../../audio/gameAudioBridge';

interface StoryTradeModalProps {
  isPt: boolean;
  gameState: GameState | null;
  onClose: () => void;
}

export const StoryTradeModal: React.FC<StoryTradeModalProps> = ({
  isPt,
  gameState,
  onClose,
}) => {
  const humans = useMemo(
    () => (gameState ? gameState.players.filter((p) => !p.isAi).sort((a, b) => a.id - b.id) : []),
    [gameState]
  );

  const [playerAId, setPlayerAId] = useState<number>(() => humans[0]?.id ?? 1);
  const [playerBId, setPlayerBId] = useState<number>(() => humans[1]?.id ?? humans[0]?.id ?? 2);
  const [offerA, setOfferA] = useState<TradableItemId[]>([]);
  const [offerB, setOfferB] = useState<TradableItemId[]>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const playerA = humans.find((p) => p.id === playerAId) || humans[0];
  const playerB =
    humans.find((p) => p.id === playerBId && p.id !== playerA?.id) ||
    humans.find((p) => p.id !== playerA?.id);

  if (!gameState || !playerA || !playerB) {
    return (
      <div className="fixed inset-0 z-50 bg-[#040B1A]/85 flex items-center justify-center p-4 pointer-events-auto">
        <div className="rounded-2xl border-[3px] border-[#38BDF8] bg-[#08152F] p-6 max-w-sm w-full text-center space-y-4 text-white">
          <h2 className="font-arcade text-sm uppercase">
            {isPt ? 'TROCA DE ITENS' : 'ITEM TRADE'}
          </h2>
          <p className="font-ui text-xs text-slate-300">
            {isPt
              ? 'São necessários pelo menos 2 jogadores para realizar trocas.'
              : 'At least 2 players are required to trade items.'}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl mb-btn-ice font-ui font-black text-xs uppercase cursor-pointer"
          >
            {isPt ? 'FECHAR' : 'CLOSE'}
          </button>
        </div>
      </div>
    );
  }

  const invA = getPlayerTradableCounts(playerA);
  const invB = getPlayerTradableCounts(playerB);

  const countInOffer = (offer: TradableItemId[], item: TradableItemId) =>
    offer.filter((i) => i === item).length;

  const addItem = (side: 'a' | 'b', item: TradableItemId) => {
    setFeedback(null);
    const inv = side === 'a' ? invA : invB;
    const offer = side === 'a' ? offerA : offerB;
    if (countInOffer(offer, item) >= inv[item]) return;
    uiAudio.playMove();
    if (side === 'a') setOfferA([...offerA, item]);
    else setOfferB([...offerB, item]);
  };

  const removeItem = (side: 'a' | 'b', item: TradableItemId) => {
    setFeedback(null);
    const offer = side === 'a' ? offerA : offerB;
    const idx = offer.indexOf(item);
    if (idx === -1) return;
    uiAudio.playCancel();
    const next = [...offer];
    next.splice(idx, 1);
    if (side === 'a') setOfferA(next);
    else setOfferB(next);
  };

  const validation = validateEquivalentTrade(playerA, playerB, offerA, offerB);
  const isEquivalent = offerA.length > 0 && offerA.length === offerB.length;

  const handleConfirm = () => {
    const res = executeEquivalentTrade(gameState, playerA.id, playerB.id, offerA, offerB);
    if (!res.ok) {
      uiAudio.playCancel();
      setFeedback({ ok: false, msg: (isPt ? res.errorPt : res.errorEn) || 'Erro na troca' });
      return;
    }
    hudSnapshotStore.publishHudSnapshot({ ...gameState });
    setOfferA([]);
    setOfferB([]);
    setFeedback({
      ok: true,
      msg: isPt ? 'Troca equivalente concluída!' : 'Equivalent trade completed!',
    });
  };

  const renderColumn = (
    side: 'a' | 'b',
    player: typeof playerA,
    inv: Record<TradableItemId, number>,
    offer: TradableItemId[]
  ) => {
    const charDef = CHARACTERS[player.character] || CHARACTERS.vektor;
    return (
      <div className="rounded-xl bg-[#040B1A] border-2 border-[#1E3A8A] p-3 flex flex-col gap-2.5 min-h-0">
        <div className="flex items-center justify-between gap-2">
          <select
            value={player.id}
            onChange={(e) => {
              const nextId = Number(e.target.value);
              setFeedback(null);
              if (side === 'a') {
                setPlayerAId(nextId);
                setOfferA([]);
                if (nextId === playerB.id) {
                  const alt = humans.find((h) => h.id !== nextId);
                  if (alt) setPlayerBId(alt.id);
                  setOfferB([]);
                }
              } else {
                setPlayerBId(nextId);
                setOfferB([]);
                if (nextId === playerA.id) {
                  const alt = humans.find((h) => h.id !== nextId);
                  if (alt) setPlayerAId(alt.id);
                  setOfferA([]);
                }
              }
            }}
            className="bg-[#0F244A] border border-[#38BDF8]/60 rounded-lg px-2.5 py-1 font-ui font-black text-xs text-white uppercase cursor-pointer"
          >
            {humans.map((h) => (
              <option key={h.id} value={h.id}>
                P{h.id} · {(CHARACTERS[h.character] || CHARACTERS.vektor).name}
              </option>
            ))}
          </select>
          <span className="px-2 py-0.5 rounded bg-[#FFD014] text-[#0A1D3B] font-arcade text-[10px]">
            {offer.length} {isPt ? 'ITENS' : 'ITEMS'}
          </span>
        </div>

        <div className="text-[10px] font-ui font-bold text-slate-400 uppercase">
          {charDef.name} · {isPt ? 'Selecione para oferecer' : 'Select items to offer'}
        </div>

        <div className="space-y-1.5 overflow-y-auto max-h-[260px] pr-1">
          {TRADABLE_ITEMS.map((meta) => {
            const owned = inv[meta.id];
            const offered = countInOffer(offer, meta.id);
            if (owned <= 0 && offered <= 0) return null;
            return (
              <div
                key={meta.id}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#0B1730] border border-white/10"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: meta.accent }}
                  />
                  <span className="font-ui font-black text-xs text-white truncate">
                    {isPt ? meta.labelPt : meta.labelEn}
                  </span>
                  <span className="font-ui font-bold text-[10px] text-slate-400">
                    ({owned})
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={offered <= 0}
                    onClick={() => removeItem(side, meta.id)}
                    className="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30 flex items-center justify-center text-white cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-5 text-center font-arcade text-[11px] text-[#FACC15]">
                    {offered}
                  </span>
                  <button
                    type="button"
                    disabled={offered >= owned}
                    onClick={() => addItem(side, meta.id)}
                    className="w-6 h-6 rounded bg-[#1D4ED8] hover:bg-[#2563EB] disabled:opacity-30 flex items-center justify-center text-white cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
          {TRADABLE_ITEMS.every((m) => inv[m.id] <= 0) && (
            <div className="py-6 text-center font-ui text-xs text-slate-400">
              {isPt ? 'Nenhum item extra para trocar.' : 'No extra items to trade.'}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#040B1A]/85 flex items-center justify-center p-3 sm:p-5 pointer-events-auto">
      <div className="w-full max-w-[760px] max-h-[92dvh] rounded-2xl border-[3px] border-[#FACC15] bg-[#08152F] text-white shadow-2xl flex flex-col overflow-hidden">
        <div className="px-4 py-3 bg-[#040B1A] border-b border-white/15 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-[#FACC15]" />
            <div>
              <h2 className="font-arcade text-sm sm:text-base uppercase tracking-wide">
                {isPt ? 'TROCA EQUIVALENTE DE ITENS' : 'EQUIVALENT ITEM TRADE'}
              </h2>
              <p className="font-ui font-bold text-[10px] text-[#7DD3FC] uppercase">
                {isPt
                  ? 'REGRA: SEMPRE 1 POR 1, 2 POR 2... NUNCA DOAÇÃO'
                  : 'RULE: ALWAYS 1 FOR 1, 2 FOR 2... NO DONATIONS'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              uiAudio.playCancel();
              onClose();
            }}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 overflow-y-auto">
          {renderColumn('a', playerA, invA, offerA)}
          {renderColumn('b', playerB, invB, offerB)}
        </div>

        <div className="px-4 pb-4 space-y-2.5">
          <div
            className={`px-3 py-2 rounded-xl border-2 font-ui font-black text-xs flex items-center justify-between gap-2 ${
              feedback?.ok
                ? 'bg-emerald-950/90 border-emerald-400 text-emerald-200'
                : validation.ok
                ? 'bg-emerald-950/70 border-emerald-400/70 text-emerald-200'
                : 'bg-amber-950/75 border-amber-400/70 text-amber-200'
            }`}
          >
            <span className="flex items-center gap-1.5">
              {validation.ok || feedback?.ok ? (
                <Check className="w-4 h-4 shrink-0" />
              ) : (
                <ShieldAlert className="w-4 h-4 shrink-0" />
              )}
              <span>
                {feedback
                  ? feedback.msg
                  : validation.ok
                  ? isPt
                    ? `Troca equivalente válida (${offerA.length} x ${offerB.length})`
                    : `Valid equivalent trade (${offerA.length} x ${offerB.length})`
                  : (isPt ? validation.errorPt : validation.errorEn) || ''}
              </span>
            </span>
            <span className="font-arcade text-[11px] shrink-0">
              {offerA.length} = {offerB.length}
            </span>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl mb-btn-ice font-ui font-black text-xs uppercase cursor-pointer"
            >
              {isPt ? 'FECHAR' : 'CLOSE'}
            </button>
            <button
              type="button"
              disabled={!validation.ok || !isEquivalent}
              onClick={handleConfirm}
              className="px-5 py-2.5 rounded-xl mb-btn-gold disabled:opacity-40 disabled:cursor-not-allowed font-ui font-black text-xs uppercase flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4" />
              <span>{isPt ? 'CONFIRMAR TROCA' : 'CONFIRM TRADE'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
