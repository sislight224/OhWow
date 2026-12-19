// Chapter 1, Village Green: globes 9 and 10 (globes 1 to 8 live in levels.ts).

import type { Level } from '../core/types';
import { SNOW, WALL } from './kit';

export const VILLAGE: readonly Level[] = [
  {
    name: 'Lantern Row', par: 45,
    hint: 'Three shelves, lanterns at every end. Tip the globe gently so Glimmer rolls along a shelf instead of flying off it.',
    talk: {
      rose: 'Every lantern on the row is out!',
      ivy: 'Roll along each shelf. The stars sit right at the ends.',
      glimmer: 'Lanterns! I love a lantern. Light them all, {name}!', mood: 'happy',
    },
    build(a) {
      a.rect(32, 32, 68, 38, SNOW); a.rect(60, 56, 96, 62, SNOW); a.rect(32, 80, 68, 86, SNOW);
      a.rect(28, 38, 72, 42, WALL);
      a.rect(56, 62, 100, 66, WALL);
      a.rect(28, 86, 72, 90, WALL);
      a.start(50, 24);
      a.star(22, 34); a.star(84, 40); a.star(106, 58); a.star(22, 80); a.star(50, 104);
      a.exitAt(90, 56);
    },
  },
  {
    name: 'Village Square', par: 50,
    hint: 'The square is split four ways. Each corner hides a star: go round the ends of the cross to reach them.',
    talk: {
      rose: 'Four corners, four stars. Which first?',
      ivy: 'Round the ends of the cross. The middle is solid.',
      glimmer: 'The village square! I can see every corner from here.', mood: 'wow',
    },
    build(a) {
      a.polar(40, 60, 100, 170, SNOW);
      a.polar(40, 60, 280, 350, SNOW);
      a.rect(61, 30, 67, 98, WALL);
      a.rect(30, 61, 98, 67, WALL);
      a.start(40, 28);
      a.star(48, 48); a.star(82, 46); a.star(46, 82); a.star(82, 82);
      a.starAt(135, 50);
      a.exitAt(-90, 54);
    },
  },
];
