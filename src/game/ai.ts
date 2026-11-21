/**
 * MechaBombers - Authentic Action-Driven Bot AI Facade
 * Re-exports modular Bot AI systems cleanly.
 */
import { BotController } from './ai/botController';

export { BotController };
export const botBrain = new BotController();
