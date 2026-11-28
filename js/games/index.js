// The list of games, in the order they appear. Each module exports one game definition.
import snip from './snip.js';
import monster from './monster.js';
import rex from './rex.js';
import glider from './glider.js';
const LIST = [monster, rex, glider, snip];
export const GAMES = Object.fromEntries(LIST.map(g => [g.id, g]));
export const ORDER = LIST.map(g => g.id);
export const TAGS = ['Sports', 'Action', 'Skill', 'Puzzle', 'Rhythm'];
