// The list of games, in the order they appear. Each module exports one game definition.
import snip from './snip.js';
const LIST = [snip];
export const GAMES = Object.fromEntries(LIST.map(g => [g.id, g]));
export const ORDER = LIST.map(g => g.id);
export const TAGS = ['Sports', 'Action', 'Skill', 'Puzzle', 'Rhythm'];
