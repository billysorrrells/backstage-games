import { withGraphics } from './graphics.js';
import snowball from './snowball.js';
import putt from './putt.js';
import bike from './bike.js';
import boxing from './boxing.js';
import beans from './beans.js';
import miners from './miners.js';
import cookies from './cookies.js';
import redlight from './redlight.js';
import rock from './rock.js';
import shootout from './shootout.js';
import hotdogs from './hotdogs.js';
import lasers from './lasers.js';
import papers from './papers.js';
import sled from './sled.js';
import snowman from './snowman.js';
import fruitcake from './fruitcake.js';
import stack from './stack.js';
import fishing from './fishing.js';
import claw from './claw.js';
import tug from './tug.js';
import monster from './monster.js';

export const games = [
  snowball, putt, bike, boxing, beans, miners, cookies, redlight, rock, shootout, hotdogs, lasers, papers, sled, snowman, fruitcake, stack, fishing, claw, tug, monster
].map(withGraphics);
