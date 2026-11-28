// The list of games, in the order they appear. Each module exports one game definition.
import snip from './snip.js';
import monster from './monster.js';
import rex from './rex.js';
import glider from './glider.js';
import football from './football.js';
import flip from './flip.js';
import bowling from './bowling.js';
import penalty from './penalty.js';
import puck from './puck.js';
import putt from './putt.js';
import hopper from './hopper.js';
import lily from './lily.js';
const LIST = [football, flip, monster, rex, glider, snip, bowling, penalty, puck, putt, hopper, lily];
export const GAMES = Object.fromEntries(LIST.map(g => [g.id, g]));
export const ORDER = LIST.map(g => g.id);
export const TAGS = ['Sports', 'Action', 'Skill', 'Puzzle', 'Rhythm'];
