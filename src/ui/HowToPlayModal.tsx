/**
 * MechaBombers - Player Manual & Creature Guide Modal
 */

import React from 'react';
import { GameSettings } from '../game/types';
import { MOUNTS } from '../game/constants';
import { sound } from '../audio/soundEngine';
import { X, Sparkles } from 'lucide-react';

interface HowToPlayModalProps {
  settings: GameSettings;
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ settings, onClose }) => {
  const isPt = settings.language === 'pt';

  return (
    <div className="fixed inset-0 z-50 bg-[#0A1D3B]/65 backdrop-blur-xs flex items-center justify-center p-4 select-none">
      <div className="mb-panel max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 bg-gradient-to-b from-[#FFFFFF] to-[#E2EEFF] border-b-2 border-[#0F2B5B]">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#F59E0B]" />
            <h2 className="font-ui font-black text-sm sm:text-base text-[#0A1D3B] uppercase">
              {isPt ? 'MANUAL DO JOGADOR & MONTÁVEIS' : 'PLAYER MANUAL & MOUNTS'}
            </h2>
          </div>
          <button
            data-back-button="true"
            onClick={() => {
              sound.playMenuCancel();
              onClose();
            }}
            className="p-1.5 mb-btn-ice cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6 text-xs text-[#334155] bg-white">
          {/* Controls */}
          <div>
            <h3 className="font-ui font-black text-xs text-[#0A1D3B] mb-3 pb-1 border-b-2 border-[#CBD5E1] uppercase">
              {isPt ? 'CONTROLES DO TECLADO & GAMEPAD' : 'KEYBOARD & GAMEPAD CONTROLS'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="p-2.5 rounded-xl bg-[#EAF2FF] border border-[#93C5FD] flex justify-between items-center gap-2">
                <span className="font-bold text-[#0A1D3B]">{isPt ? 'Movimentação' : 'Movement'}</span>
                <span className="font-ui font-extrabold text-[11px] text-[#1E3A8A] bg-white border border-[#93C5FD] px-2 py-1 rounded-lg">
                  WASD / Setas
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#EAF2FF] border border-[#93C5FD] flex justify-between items-center gap-2">
                <span className="font-bold text-[#0A1D3B]">{isPt ? 'Posicionar Bomba' : 'Place Bomb'}</span>
                <span className="font-ui font-extrabold text-[11px] text-[#92400E] bg-[#FEF08A] border border-[#0F2B5B] px-2 py-1 rounded-lg">
                  Espaço / Botão A
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#EAF2FF] border border-[#93C5FD] flex justify-between items-center gap-2">
                <span className="font-bold text-[#0A1D3B]">{isPt ? 'Luva / Soco / Montaria' : 'Glove / Punch / Mount'}</span>
                <span className="font-ui font-extrabold text-[11px] text-[#1E3A8A] bg-[#DBEAFE] border border-[#0F2B5B] px-2 py-1 rounded-lg">
                  E / K / X, Y, B
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#EAF2FF] border border-[#93C5FD] flex justify-between items-center gap-2">
                <span className="font-bold text-[#0A1D3B]">{isPt ? 'Alternar Câmera' : 'Cycle Camera'}</span>
                <span className="font-ui font-extrabold text-[11px] text-[#14532D] bg-[#DCFCE7] border border-[#0F2B5B] px-2 py-1 rounded-lg">
                  Tecla C
                </span>
              </div>
            </div>
          </div>

          {/* Mounts System */}
          <div>
            <h3 className="font-ui font-black text-xs text-[#0A1D3B] mb-2 pb-1 border-b-2 border-[#CBD5E1] uppercase">
              {isPt ? 'MONTÁVEIS BIOLÓGICOS' : 'BIOLOGICAL MOUNTS'}
            </h3>
            <p className="text-[#475569] mb-3">
              {isPt
                ? 'Coletar um OVO choca uma criatura biológica. A montaria absorve 1 explosão letal pelo piloto e concede invulnerabilidade temporária!'
                : 'Collecting an EGG hatches a biological creature. The mount absorbs 1 lethal blast for the rider!'}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {Object.values(MOUNTS).map((m) => (
                <div
                  key={m.type}
                  className="p-3 rounded-xl bg-[#F8FBFF] border-2 border-[#93C5FD] flex flex-col justify-between"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <div
                      className="w-3.5 h-3.5 rounded-full border border-[#0F2B5B]"
                      style={{ backgroundColor: m.color }}
                    />
                    <span className="font-ui font-black text-xs text-[#0A1D3B]">
                      {isPt ? m.namePt : m.nameEn}
                    </span>
                  </div>
                  <div className="font-bold text-[#B45309] text-[11px] mb-1">
                    {isPt ? m.abilityPt : m.abilityEn}
                  </div>
                  <p className="text-[11px] text-[#475569]">
                    {isPt ? m.descriptionPt : m.descriptionEn}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Power-up guide */}
          <div>
            <h3 className="font-ui font-black text-xs text-[#0A1D3B] mb-3 pb-1 border-b-2 border-[#CBD5E1] uppercase">
              {isPt ? 'ITENS E ARSENAL COMPLETO' : 'ITEMS & COMPLETE ARSENAL'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                { title: '🛼 PATINS AZUIS (SPEED UP)', color: 'text-[#1668F0]', pt: 'Aumenta a velocidade do personagem. Acumulativo.', en: 'Increases movement speed. Cumulative.' },
                { title: '🔥 FOGO EXTRA (FIRE UP)', color: 'text-[#C2410C]', pt: 'Aumenta o alcance da explosão em +1 bloco. Acumulativo.', en: 'Increases bomb blast radius by +1 tile.' },
                { title: '💣 BOMBA EXTRA (BOMB UP)', color: 'text-[#0A1D3B]', pt: 'Permite soltar mais uma bomba simultânea.', en: 'Allows placing an additional simultaneous bomb.' },
                { title: '🧤 LUVA BRANCA (THROW)', color: 'text-[#92400E]', pt: 'Segure o botão de bomba para erguer e arremessar bombas até 5 blocos.', en: 'Hold bomb button to carry overhead and fling up to 5 tiles.' },
                { title: '🦵 CHUTE DE BOMBA (KICK)', color: 'text-[#1E3A8A]', pt: 'Ande contra bombas para chutá-las pela arena.', en: 'Walk into bombs to kick and slide them across the grid.' },
                { title: '🥊 LUVA DE BOXE (PUNCH)', color: 'text-[#B91C1C]', pt: 'Soque bombas e oponentes à frente, lançando-os até 4 blocos.', en: 'Punch bombs or rivals forward up to 4 tiles away.' },
                { title: '⚡ BOMBA COM ESPINHOS', color: 'text-[#7E22CE]', pt: 'Chamas perfurantes que atravessam blocos macios.', en: 'Piercing flames tear through soft blocks.' },
                { title: '⭐ BOMBA COM "P" (FULL FIRE)', color: 'text-[#B45309]', pt: 'Eleva o alcance da explosão ao máximo (15 blocos).', en: 'Grants maximum blast power (15 tiles).' },
                { title: '🟢 BOMBA GELATINA (RUBBER)', color: 'text-[#15803D]', pt: 'Quica pela arena ao ser arremessada ou socada.', en: 'Bounces across the arena when thrown or punched.' },
                { title: '💖 CORAÇÃO (EXTRA LIFE)', color: 'text-[#BE123C]', pt: 'Concede 1 vida extra com invulnerabilidade temporária.', en: 'Grants an extra life with brief invulnerability.' },
                { title: '💀 CAVEIRA (SKULL CURSE)', color: 'text-[#6D28D9]', pt: 'Aplica maldição misteriosa transmissível por contato.', en: 'Inflicts a mysterious transferable curse.' },
                { title: '🥚 OVO DE MONTARIA', color: 'text-[#0F766E]', pt: 'Choca uma criatura montável que absorve 1 golpe letal.', en: 'Hatches a rideable mount that absorbs 1 lethal hit.' },
              ].map((entry) => (
                <div key={entry.title} className="p-2.5 rounded-xl bg-[#EAF2FF] border border-[#93C5FD]">
                  <span className={`font-ui font-black text-[11px] block mb-1 ${entry.color}`}>{entry.title}</span>
                  <span className="text-[11px] text-[#475569] leading-snug block">
                    {isPt ? entry.pt : entry.en}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t-2 border-[#0F2B5B] bg-gradient-to-b from-[#F1F6FF] to-[#DFECFF] flex justify-end">
          <button
            onClick={() => {
              sound.playMenuSelect();
              onClose();
            }}
            className="px-5 py-2 mb-btn-gold font-ui font-black text-xs sm:text-sm cursor-pointer whitespace-nowrap"
          >
            {isPt ? 'ENTENDIDO!' : 'GOT IT!'}
          </button>
        </div>
      </div>
    </div>
  );
};
