/**
 * MechaBombers - Mounts Guide Showcase
 * Delegates directly to the unified full-screen 3D spotlight guide pre-selected on Mounts.
 */

import React from 'react';
import { GameSettings } from '../game/types';
import { EncyclopediaModal } from './EncyclopediaModal';

interface MountsGuideModalProps {
  settings: GameSettings;
  onClose: () => void;
}

export const MountsGuideModal: React.FC<MountsGuideModalProps> = ({ settings, onClose }) => {
  return <EncyclopediaModal settings={settings} onClose={onClose} initialTab="mounts" />;
};
