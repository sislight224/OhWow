// Chapter 2, Frosted Woods: globes 11 to 20. Deep snow, digging, and not freezing in it.

import type { Level } from '../core/types';
import { disc, EMPTY, HOLLY, ICE, line, ring, SNOW, tree, WALL } from './kit';

export const WOODS: readonly Level[] = [
  {
    name: 'Pine Needles', par: 45,
    hint: 'Welcome to the Frosted Woods! Snow slides off the pines. Weave between the trees for the stars.',
    talk: {
      rose: 'Mind the needles. They tickle!',
      ivy: 'Snow slides off the branches. Watch where it lands.',
      glimmer: 'Real pine trees! It smells like Christmas in here.', mood: 'love',
    },
    build(a) {
      a.rect(32, 46, 48, 54, SNOW); a.rect(80, 46, 96, 54, SNOW); a.rect(56, 8, 72, 18, SNOW);
      tree(a, 40, 54, 28, WALL);
      tree(a, 88, 54, 28, WALL);
      tree(a, 64, 18, 24, WALL);
      a.start(64, 92);
      a.star(64, 66); a.star(20, 60); a.star(108, 60); a.star(40, 30); a.star(64, 110);
      a.exitAt(180, 56);
    },
  },
  {
    name: 'Buried Treasure', par: 50,
    hint: 'Five stars are buried deep in the drift. Dig with shakes, and do not sit still in the snow too long: Glimmer can freeze!',
    talk: {
      rose: 'X marks the spot. Somewhere under all that.',
      ivy: 'Shake often. If the frost ring fills, Glimmer freezes.',
      glimmer: 'Buried treasure? I was born for this. Well, made for this.', mood: 'wow',
    },
    build(a) {
      a.polar(0, 59, 15, 165, SNOW);
      a.rect(14, 52, 34, 55, WALL); a.rect(94, 52, 114, 55, WALL);
      a.start(64, 30);
      a.starAt(90, 20); a.starAt(50, 40); a.starAt(130, 40); a.starAt(70, 52); a.starAt(110, 52);
      a.exitAt(-90, 54);
    },
  },
  {
    name: 'Snow Tunnels', par: 45,
    hint: 'The tunnels zigzag down the globe. Clear the snow out of each one on the way.',
    talk: {
      rose: 'Left, right, left. It is a snowy switchback!',
      ivy: 'Each tunnel opens at the opposite end.',
      glimmer: 'Tunnels! Echo! Echo... echo...', mood: 'happy',
    },
    build(a) {
      a.rect(30, 26, 70, 38, SNOW); a.rect(60, 50, 96, 62, SNOW); a.rect(30, 74, 70, 86, SNOW);
      a.rect(0, 38, 100, 42, WALL);
      a.rect(28, 62, 128, 66, WALL);
      a.rect(0, 86, 100, 90, WALL);
      a.start(40, 20);
      a.star(110, 30); a.star(14, 52); a.star(80, 54); a.star(110, 76); a.star(40, 102);
      a.exitAt(90, 54);
    },
  },
  {
    name: 'Hourglass', par: 70,
    hint: 'Turn the globe over and the snow pours through the neck like sand in an hourglass.',
    talk: {
      rose: 'Tick tock! Time to flip it.',
      ivy: 'The stars up top are under the snow. Pour it out first.',
      glimmer: "I'm in an hourglass! Does that make me the sand?", mood: 'wow',
    },
    build(a) {
      a.polar(14, 60, 225, 315, SNOW);
      a.polar(9, 63, 150, 210, WALL);
      a.polar(9, 63, -30, 30, WALL);
      a.start(64, 100);
      a.starAt(-90, 48); a.starAt(-120, 40); a.starAt(-60, 40); a.starAt(65, 44); a.starAt(115, 44);
      a.exitAt(90, 56);
    },
  },
  {
    name: 'Frozen Pond', par: 45,
    hint: 'The pond is pure ice: Glimmer slides and will not stop easily. Snow banks give some grip.',
    talk: {
      rose: 'Skating! Can I have a go after you?',
      ivy: 'Ice keeps you sliding. Brake in the snow banks.',
      glimmer: 'Wheee, I can skate! Sort of. Mostly sliding.', mood: 'happy',
    },
    build(a) {
      a.polar(48, 63, 20, 160, ICE);
      a.rect(26, 55, 46, 60, SNOW); a.rect(82, 55, 102, 60, SNOW);
      a.rect(24, 60, 48, 64, ICE); a.rect(80, 60, 104, 64, ICE); a.rect(52, 38, 76, 42, ICE);
      a.start(64, 20);
      a.star(36, 50); a.star(92, 50); a.star(64, 32);
      a.starAt(90, 40); a.starAt(45, 44); a.starAt(135, 44);
      a.exitAt(-90, 56);
    },
  },
  {
    name: "Owl's Nest", par: 70,
    hint: 'Two stars sit in the round nest in the middle. Get in through the side gaps, and back out again.',
    talk: {
      rose: 'Shh, the owl is asleep. Who? Who is asleep?',
      ivy: 'The nest opens on the left and right only.',
      glimmer: 'An owl nest! Hoo hoo! Was that a good owl?', mood: 'happy',
    },
    build(a) {
      a.rect(14, 32, 40, 40, SNOW); a.rect(88, 80, 114, 88, SNOW);
      ring(a, 14, 18, WALL, [-25, 25], [155, 205]);
      a.rect(0, 40, 44, 44, WALL);
      a.rect(84, 88, 128, 92, WALL);
      a.start(64, 26);
      a.star(58, 64); a.star(70, 64);
      a.star(36, 34); a.star(100, 30); a.star(88, 100); a.star(30, 96);
      a.exitAt(0, 56);
    },
  },
  {
    name: 'Sleigh Run', par: 40,
    hint: 'Three long slopes, back and forth. Ride each one to its end, and catch the star waiting there.',
    talk: {
      rose: 'Dashing through the snow! In a one-bauble sleigh!',
      ivy: 'Each slope only opens at one end.',
      glimmer: 'A sleigh run! Hold on to your cap, {name}!', mood: 'wow',
    },
    build(a) {
      a.rect(40, 26, 70, 34, SNOW); a.rect(70, 50, 100, 58, SNOW);
      line(a, 8, 28, 92, 42, 4, WALL);
      line(a, 122, 55, 36, 70, 4, WALL);
      line(a, 8, 86, 92, 96, 4, WALL);
      a.start(30, 22);
      a.star(64, 20); a.star(100, 48); a.star(28, 76); a.star(100, 102); a.star(40, 110);
      a.exitAt(90, 56);
    },
  },
  {
    name: 'Whiteout', par: 60,
    hint: 'A blizzard fills the globe. Shake, shake and shake again, and keep Glimmer moving so it does not freeze.',
    talk: {
      rose: 'I can not see a thing out there!',
      ivy: 'Keep Glimmer moving. Snow packs tight in a whiteout.',
      glimmer: 'Where did the world go? Oh, under the snow. All of it.', mood: 'scared',
    },
    build(a) {
      a.polar(0, 50, 0, 360, SNOW);
      ring(a, 24, 27, WALL, [80, 100], [260, 280]);
      a.start(64, 8);
      a.star(64, 64); a.starAt(30, 40); a.starAt(150, 40); a.starAt(-90, 40); a.starAt(90, 40);
      a.exitAt(180, 56);
    },
  },
  {
    name: 'Twin Firs', par: 60,
    hint: 'Holly ornaments hang on the twin firs. Bring snow down over them, or roll round them carefully.',
    talk: {
      rose: 'Pretty ornaments. Prickly ornaments.',
      ivy: 'The valley between the firs holds a star.',
      glimmer: 'Two trees, holly baubles... Wait, those are not baubles like me!', mood: 'scared',
    },
    build(a) {
      a.rect(20, 14, 60, 24, SNOW); a.rect(68, 14, 108, 24, SNOW);
      tree(a, 40, 30, 40, WALL);
      tree(a, 88, 30, 40, WALL);
      disc(a, 40, 28, 2.5, HOLLY); disc(a, 88, 28, 2.5, HOLLY);
      disc(a, 22, 58, 2.5, HOLLY); disc(a, 106, 58, 2.5, HOLLY);
      a.start(40, 96);
      a.star(64, 58); a.star(64, 92); a.star(20, 90); a.star(108, 90); a.star(64, 14);
      a.exitAt(90, 56);
    },
  },
  {
    name: 'Snow Fort', par: 50,
    hint: 'The end of the woods! Two stars are inside the fort: in through the gate at the top or the window on the right.',
    talk: {
      rose: 'A snow fort! Do we storm it?',
      ivy: 'In by the gate or the window, then dig.',
      glimmer: "A fort! I'll be the brave knight. Brave bauble. Knight bauble.", mood: 'happy',
    },
    build(a) {
      a.polar(46, 62, 110, 160, SNOW);
      a.rect(44, 70, 84, 90, SNOW);
      a.rect(38, 48, 90, 52, WALL); a.rect(38, 90, 90, 94, WALL);
      a.rect(38, 48, 42, 94, WALL); a.rect(86, 48, 90, 94, WALL);
      a.rect(58, 48, 70, 52, EMPTY); a.rect(86, 64, 90, 76, EMPTY);
      a.rect(34, 40, 46, 48, WALL); a.rect(82, 40, 94, 48, WALL);
      a.start(64, 24);
      a.star(52, 80); a.star(76, 80);
      a.star(20, 64); a.star(108, 40); a.star(64, 110);
      a.exitAt(-90, 56);
    },
  },
];
