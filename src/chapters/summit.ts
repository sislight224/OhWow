// Chapter 5, Starlit Summit: globes 41 to 50. Holly everywhere, and everything learned on the way.

import type { Level } from '../core/types';
import { CANDY, disc, EMPTY, GINGER, HOLLY, ICE, line, SNOW, tree, WALL } from './kit';

export const SUMMIT: readonly Level[] = [
  {
    name: 'Holly Garden', par: 65,
    hint: 'Welcome to the Starlit Summit! Holly beds line the floor under a blanket of snow. Keep them covered.',
    talk: {
      rose: 'A whole garden of holly. Lovely to look at...',
      ivy: '...and terrible to touch. Keep the snow on it.',
      glimmer: 'So much holly. I will be extra careful, {name}. Promise.', mood: 'scared',
    },
    build(a) {
      a.polar(56, 63, 60, 80, HOLLY); a.polar(56, 63, 100, 120, HOLLY);
      a.polar(44, 56, 55, 125, SNOW);
      a.rect(40, 42, 44, 72, WALL); a.rect(84, 42, 88, 72, WALL);
      disc(a, 42, 38, 3, HOLLY); disc(a, 86, 38, 3, HOLLY);
      a.start(64, 24);
      a.star(64, 52); a.star(24, 60); a.star(104, 60); a.starAt(70, 48); a.starAt(110, 48);
      a.exitAt(90, 52);
    },
  },
  {
    name: 'Mistletoe Arch', par: 60,
    hint: 'An arch of holly overhead with stars beneath it. Pour snow up onto the arch before you go up there yourself.',
    talk: {
      rose: 'Stars under the mistletoe!',
      ivy: 'Snow first, then Glimmer. Always snow first.',
      glimmer: 'Mistletoe? Does that mean someone has to kiss a bauble?', mood: 'love',
    },
    build(a) {
      a.polar(10, 30, 30, 150, SNOW);
      a.polar(46, 50, 200, 340, HOLLY);
      a.start(64, 84);
      a.starAt(-90, 38); a.starAt(-130, 38); a.starAt(-50, 38);
      a.star(64, 98); a.starAt(0, 40); a.starAt(180, 40);
      a.exitAt(90, 56);
    },
  },
  {
    name: 'Prickly Pass', par: 60,
    hint: 'A narrow pass with holly teeth above and below. Roll through the middle, slow and straight.',
    talk: {
      rose: 'Teeth! The pass has teeth!',
      ivy: 'Stay in the middle of the pass. Slow and straight.',
      glimmer: 'Deep breath, Glimmer. You can do this. We can do this!', mood: 'scared',
    },
    build(a) {
      a.rect(30, 30, 98, 40, SNOW);
      a.rect(20, 52, 108, 56, WALL); a.rect(20, 74, 108, 78, WALL);
      for (let x = 30; x < 98; x += 16) a.rect(x, 56, x + 4, 59, HOLLY);
      a.start(40, 22);
      a.star(36, 68); a.star(64, 68); a.star(92, 68); a.star(64, 26); a.star(64, 100);
      a.exitAt(90, 56);
    },
  },
  {
    name: 'Northern Lights', par: 55,
    hint: 'A calm night under the northern lights. Three icy arcs, and stars between them.',
    talk: {
      rose: 'Look up! The sky is dancing.',
      ivy: 'No holly tonight. Just ice. Enjoy it.',
      glimmer: 'Green, blue, purple... the sky is glowing like me!', mood: 'love',
    },
    build(a) {
      a.polar(24, 27, 225, 315, ICE);
      a.polar(36, 39, 210, 330, ICE);
      a.polar(48, 51, 195, 345, ICE);
      disc(a, 44, 92, 4, CANDY); disc(a, 84, 92, 4, CANDY);
      a.start(64, 64);
      a.starAt(-90, 32); a.starAt(-90, 44); a.starAt(-90, 56); a.starAt(-150, 44); a.starAt(-30, 44);
      a.star(64, 104);
      a.exitAt(90, 56);
    },
  },
  {
    name: 'Snow Angel', par: 60,
    hint: 'A snow angel with holly wings. The stars are round its edges. Mind the wings!',
    talk: {
      rose: 'Make a snow angel! Arms up, arms down!',
      ivy: 'Her wings are holly. Go round, not through.',
      glimmer: 'An angel! She is watching over us. Hi, angel!', mood: 'happy',
    },
    build(a) {
      a.polar(40, 62, 30, 150, SNOW); a.polar(46, 62, 200, 340, SNOW);
      disc(a, 64, 40, 6, WALL);
      tree(a, 64, 48, 30, WALL);
      line(a, 34, 54, 50, 62, 3, HOLLY); line(a, 94, 54, 78, 62, 3, HOLLY);
      a.start(64, 24);
      a.star(28, 40); a.star(100, 40); a.star(40, 92); a.star(88, 92); a.star(64, 110);
      a.exitAt(-90, 56);
    },
  },
  {
    name: 'Comet Tail', par: 55,
    hint: 'A holly pit below and candy walls at the sides. Bounce off the candy and fly over the pit for the stars.',
    talk: {
      rose: 'A comet! Make a wish!',
      ivy: 'The snow over the pit will not last. Be quick.',
      glimmer: 'I wish... for us to reach that wreath! Wish granted?', mood: 'wow',
    },
    build(a) {
      a.polar(40, 60, 220, 320, SNOW);
      a.polar(53, 63, 62, 118, HOLLY);
      a.polar(56, 63, 150, 175, CANDY); a.polar(56, 63, 5, 30, CANDY);
      a.rect(54, 48, 74, 52, WALL);
      a.start(64, 42);
      a.starAt(90, 40); a.starAt(70, 36); a.starAt(110, 36);
      a.starAt(-90, 54); a.starAt(-150, 54); a.starAt(-30, 54);
      a.exitAt(-90, 56);
    },
  },
  {
    name: 'Reindeer Ridge', par: 55,
    hint: 'Three peaks with holly on top. Stars wait in the valleys below. Roll under the peaks, never over them!',
    talk: {
      rose: 'Reindeer were here! Look at the hoof prints.',
      ivy: 'The tops of the peaks are holly. Stay in the valleys.',
      glimmer: 'Mountains! I can see the whole valley from... no, I can not. I am inside a globe.', mood: 'happy',
    },
    build(a) {
      a.polar(44, 62, 210, 330, SNOW);
      tree(a, 26, 88, 20, WALL); tree(a, 64, 76, 32, WALL); tree(a, 102, 88, 20, WALL);
      disc(a, 26, 87, 2.5, HOLLY); disc(a, 64, 75, 2.5, HOLLY); disc(a, 102, 87, 2.5, HOLLY);
      a.start(64, 24);
      a.star(44, 116); a.star(84, 116); a.starAt(-90, 54); a.starAt(200, 54); a.starAt(-20, 54);
      a.exitAt(180, 56);
    },
  },
  {
    name: 'Frostbite', par: 65,
    hint: 'Icy shelves that end in holly. On ice Glimmer slides, so brake early and turn gently.',
    talk: {
      rose: 'Ice and holly together? That is just mean.',
      ivy: 'Brake early. Ice does not forgive.',
      glimmer: 'Slippery AND prickly. My two least favourite things.', mood: 'scared',
    },
    build(a) {
      a.rect(24, 36, 40, 44, SNOW);
      a.rect(20, 44, 80, 48, ICE); a.rect(80, 40, 84, 48, HOLLY);
      a.rect(48, 72, 108, 76, ICE); a.rect(44, 68, 48, 76, HOLLY);
      a.polar(54, 63, 30, 150, ICE);
      a.start(40, 24);
      a.star(30, 32); a.star(68, 38); a.star(100, 66); a.star(60, 64); a.star(64, 104); a.star(100, 30);
      a.exitAt(90, 56);
    },
  },
  {
    name: 'Midnight Bells', par: 75,
    hint: 'Three gingerbread bells, each with a star inside and a holly clapper. Get in from below, carefully.',
    talk: {
      rose: 'It is nearly midnight! Ring the bells!',
      ivy: 'The clappers are holly. Slip past them.',
      glimmer: 'Ding dong! Almost Christmas, {name}. I can feel it.', mood: 'love',
    },
    build(a) {
      a.polar(46, 62, 30, 150, SNOW);
      for (const [x, y] of [[36, 44], [92, 44], [64, 80]] as const) {
        disc(a, x, y, 10, GINGER);
        disc(a, x, y + 2, 7, EMPTY);
        a.rect(x - 10, y + 3, x + 11, y + 11, EMPTY);
        disc(a, x, y + 6, 1.5, HOLLY);
      }
      a.start(64, 58);
      a.star(36, 42); a.star(92, 42); a.star(64, 78);
      a.star(64, 24); a.starAt(150, 50); a.starAt(30, 50);
      a.exitAt(-90, 56);
    },
  },
  {
    name: 'Christmas Morning', par: 90,
    hint: 'The very last globe! Climb up through the heart of the tree, put the star on top, then bring Glimmer home to the presents.',
    talk: {
      rose: 'It is Christmas morning! Wake up, wake up!',
      ivy: 'One last tree to light. Together, Rose.',
      glimmer: 'Christmas morning, {name}! Our very last globe. Let us make it the brightest.', mood: 'love',
    },
    build(a) {
      a.polar(52, 62, 225, 315, SNOW);
      a.polar(56, 63, 60, 120, ICE);
      line(a, 58, 26, 40, 46, 3, WALL); line(a, 70, 26, 88, 46, 3, WALL);
      line(a, 57, 48, 32, 68, 3, WALL); line(a, 71, 48, 96, 68, 3, WALL);
      line(a, 57, 70, 24, 92, 3, WALL); line(a, 71, 70, 104, 92, 3, WALL);
      for (const [x, y] of [[40, 46], [88, 46], [32, 68], [96, 68], [24, 92], [104, 92]] as const) disc(a, x, y, 2.5, HOLLY);
      a.rect(60, 92, 68, 108, GINGER);
      a.rect(34, 98, 44, 106, CANDY); a.rect(84, 98, 94, 106, CANDY);
      a.start(50, 114);
      a.star(64, 36); a.star(64, 58); a.star(64, 80); a.starAt(190, 54); a.starAt(-10, 54); a.starAt(-90, 54);
      a.exitAt(90, 56);
    },
  },
];
