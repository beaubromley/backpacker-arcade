// The list of games, in the order they appear. Each module exports one game definition.
import snip from './snip.js';
import monster from './monster.js';
import rex from './rex.js';
import glider from './glider.js';
import football from './football.js';
import flip from './flip.js';
const LIST = [football, flip, monster, rex, glider, snip];
export const GAMES = Object.fromEntries(LIST.map(g => [g.id, g]));
export const ORDER = LIST.map(g => g.id);
export const TAGS = ['Sports', 'Action', 'Skill', 'Puzzle', 'Rhythm'];
