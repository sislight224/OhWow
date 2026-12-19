// Chapter 4, Gingerbread Town: globes 31 to 40. Gingerbread crumbles when Glimmer hits it hard.

import type { Level } from '../core/types';
import { CANDY, disc, EMPTY, GINGER, HOLLY, house, ICE, ring, SNOW, WALL } from './kit';

export const GINGER_TOWN: readonly Level[] = [
  {
    name: 'Cookie Jar', par: 65,
    hint: 'Welcome to Gingerbread Town! Three stars are in the cookie jar. Drop on the gingerbread lid hard to break in.',
    talk: {
      rose: 'Hands out of the cookie jar! Well... baubles out.',
      ivy: 'Hit the lid hard and it crumbles.',
      glimmer: 'Cookies! I can not eat them, but I can smash them.', mood: 'happy',
    },
    build(a) {
      a.rect(40, 56, 44, 100, WALL); a.rect(84, 56, 88, 100, WALL); a.rect(40, 96, 88, 100, WALL);
      a.rect(44, 56, 84, 60, GINGER);
      a.start(64, 46);
      a.star(50, 90); a.star(64, 90); a.star(78, 90);
      a.starAt(0, 54); a.starAt(-90, 54);
      a.exitAt(90, 56);
    },
  },
  {
    name: 'Crumb Trail', par: 55,
    hint: 'Three gingerbread walls split the globe. Build up speed across each room and crash through.',
    talk: {
      rose: 'Follow the crumbs!',
      ivy: 'Turn the globe on its side to get a long run up.',
      glimmer: 'Crash through walls? This is my kind of town.', mood: 'wow',
    },
    build(a) {
      for (const x of [40, 62, 84]) a.rect(x, 0, x + 4, 128, GINGER);
      a.start(24, 44);
      a.star(22, 76); a.star(53, 84); a.star(53, 40); a.star(75, 112); a.star(104, 64);
      a.exitAt(0, 56);
    },
  },
  {
    name: 'Gingerbread Houses', par: 55,
    hint: 'A star in every house. The doors are in the floors, or you can make a door of your own.',
    talk: {
      rose: 'Knock knock! Is anybody home?',
      ivy: 'Doors are underneath. Or just break a wall.',
      glimmer: 'Little houses! Do the people inside have tiny baubles too?', mood: 'love',
    },
    build(a) {
      a.rect(16, 40, 44, 50, SNOW); a.rect(84, 40, 112, 50, SNOW);
      house(a, 16, 62, 28, 24, GINGER, GINGER);
      house(a, 50, 76, 28, 24, GINGER, GINGER);
      house(a, 84, 62, 28, 24, GINGER, GINGER);
      a.start(64, 24);
      a.star(30, 74); a.star(64, 88); a.star(98, 74); a.star(64, 44); a.star(64, 114);
      a.exitAt(-90, 56);
    },
  },
  {
    name: 'Icing Rooftops', par: 75,
    hint: 'The roofs are iced and slippery. Stars sit on top of both houses and inside them.',
    talk: {
      rose: 'Fresh icing! Do not slip!',
      ivy: 'Ice on the roofs. Roll slowly over the peaks.',
      glimmer: 'Iced roofs! Like a cake. A big, slippery cake.', mood: 'wow',
    },
    build(a) {
      house(a, 20, 64, 30, 24, GINGER, ICE);
      house(a, 78, 64, 30, 24, GINGER, ICE);
      a.rect(60, 40, 68, 100, WALL);
      a.start(40, 104);
      a.star(35, 48); a.star(93, 48); a.star(35, 80); a.star(93, 80); a.star(64, 34); a.star(64, 112);
      a.exitAt(-90, 56);
    },
  },
  {
    name: "Baker's Oven", par: 70,
    hint: 'The round oven is all gingerbread. Smash in for the stars, then smash out again.',
    talk: {
      rose: 'Something smells delicious!',
      ivy: 'Break in, then break out. The oven is closed all round.',
      glimmer: 'Is it warm in there? I could use warming up.', mood: 'happy',
    },
    build(a) {
      a.polar(46, 62, 30, 150, SNOW);
      ring(a, 20, 26, GINGER);
      a.polar(10, 20, 40, 140, SNOW);
      a.start(64, 14);
      a.star(64, 56); a.star(56, 70); a.star(72, 70);
      a.starAt(-45, 44); a.starAt(-135, 44); a.starAt(90, 46);
      a.exitAt(180, 56);
    },
  },
  {
    name: 'Shortbread Stairs', par: 60,
    hint: 'Shortbread steps go down to the right. Under the snow at the bottom there is holly, so keep it covered.',
    talk: {
      rose: 'Step, step, step... crunch!',
      ivy: 'Holly lies under that snow. Keep it buried.',
      glimmer: 'Stairs made of biscuits! Mind if I take them two at a time?', mood: 'happy',
    },
    build(a) {
      a.polar(57, 63, 72, 108, HOLLY);
      a.polar(42, 57, 62, 118, SNOW);
      for (let k = 0; k < 5; k++) a.rect(16 + k * 18, 36 + k * 14, 34 + k * 18, 40 + k * 14, GINGER);
      a.start(30, 24);
      for (let k = 0; k < 5; k++) a.star(25 + k * 18, 29 + k * 14);
      a.exitAt(0, 54);
    },
  },
  {
    name: 'Sweet Street', par: 40,
    hint: 'Candy walls at both ends of the street fling you into the gingerbread. Use the bounce to break through.',
    talk: {
      rose: 'The sweetest street in town!',
      ivy: 'Bounce off the candy for the speed to break the walls.',
      glimmer: 'Candy at both ends? Boing, crunch, boing, crunch!', mood: 'happy',
    },
    build(a) {
      a.rect(10, 80, 118, 84, WALL); a.rect(58, 80, 70, 84, EMPTY);
      a.rect(36, 56, 40, 80, GINGER); a.rect(88, 56, 92, 80, GINGER);
      a.rect(4, 56, 14, 80, CANDY); a.rect(114, 56, 124, 80, CANDY);
      a.start(50, 30);
      a.star(24, 70); a.star(64, 70); a.star(104, 70); a.star(64, 100); a.star(64, 36);
      a.exitAt(90, 56);
    },
  },
  {
    name: 'Ginger Maze', par: 90,
    hint: 'A maze of walls. Some doorways are blocked by gingerbread: smash them for a shortcut.',
    talk: {
      rose: 'Which way? This way! No, that way!',
      ivy: 'Gingerbread doors are shortcuts. Grey walls are not.',
      glimmer: 'A maze! I am going to get so delightfully lost.', mood: 'wow',
    },
    build(a) {
      for (const y of [44, 84]) a.rect(0, y - 1, 128, y + 2, WALL);
      for (const x of [44, 84]) a.rect(x - 1, 0, x + 2, 128, WALL);
      const door = (x0: number, y0: number, x1: number, y1: number, ginger: boolean): void =>
        a.rect(x0, y0, x1, y1, ginger ? GINGER : EMPTY);
      // The way round: from the middle, left, down the left side, along the bottom and up the right.
      door(57, 43, 71, 46, false); door(43, 57, 46, 71, false); door(14, 43, 28, 46, false); door(14, 83, 28, 86, false);
      door(43, 92, 46, 106, false); door(83, 92, 86, 106, false); door(100, 83, 114, 86, false);
      // Gingerbread shortcuts.
      door(83, 57, 86, 71, true); door(57, 83, 71, 86, true); door(100, 43, 114, 46, true);
      a.start(64, 26);
      a.star(26, 34); a.star(104, 66); a.star(64, 74); a.star(26, 100); a.star(102, 104);
      a.exit(64, 104);
    },
  },
  {
    name: 'Crumbling Bridge', par: 50,
    hint: 'A gingerbread bridge over a holly pit. Smash the bridge too hard and there is nothing under you but holly!',
    talk: {
      rose: 'Gently over the bridge... gently...',
      ivy: 'Hit the bridge hard and it breaks. Holly waits below.',
      glimmer: "Crumbling? Holly underneath? Who builds these bridges?", mood: 'scared',
    },
    build(a) {
      a.polar(54, 63, 55, 125, HOLLY);
      a.polar(48, 62, 220, 320, SNOW);
      a.rect(20, 76, 44, 80, GINGER); a.rect(52, 84, 76, 88, GINGER); a.rect(84, 76, 108, 80, GINGER);
      a.start(30, 70);
      a.star(64, 78); a.star(98, 70); a.starAt(180, 54); a.starAt(0, 54); a.starAt(-90, 54);
      a.exitAt(-90, 56);
    },
  },
  {
    name: 'Town Hall', par: 60,
    hint: 'The end of Gingerbread Town! Three stars inside the hall and three outside. Break in through any wall.',
    talk: {
      rose: 'The town hall clock is about to strike!',
      ivy: 'Every wall of the hall is gingerbread. Pick one and smash.',
      glimmer: 'A whole town hall, just for us? I feel very important.', mood: 'love',
    },
    build(a) {
      a.polar(40, 62, 200, 340, SNOW);
      house(a, 34, 60, 60, 40, GINGER, WALL);
      a.rect(58, 26, 70, 44, WALL);
      disc(a, 64, 32, 3, CANDY);
      a.rect(18, 86, 22, 96, GINGER); a.rect(106, 86, 110, 96, GINGER);
      a.start(64, 112);
      a.star(48, 86); a.star(80, 86); a.star(64, 72);
      a.starAt(180, 50); a.starAt(0, 50); a.starAt(-120, 50);
      a.exitAt(-90, 56);
    },
  },
];
