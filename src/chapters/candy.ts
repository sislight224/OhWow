// Chapter 3, Candy Workshop: globes 21 to 30. Bouncy candy, slippery ice.

import type { Level } from '../core/types';
import { CANDY, disc, GINGER, HOLLY, ICE, line, ring, SNOW, starRing, WALL } from './kit';

export const CANDY_WORKSHOP: readonly Level[] = [
  {
    name: 'Peppermint Pinball', par: 40,
    hint: 'Welcome to the Candy Workshop! Every peppermint is a bumper. Bounce between them to reach the stars.',
    talk: {
      rose: 'Ding ding ding! High score!',
      ivy: 'The peppermints bounce you hard. Small turns.',
      glimmer: "Pinball! I'm the ball! I'm always the ball.", mood: 'happy',
    },
    build(a) {
      for (const [x, y] of [[44, 40], [84, 40], [64, 56], [36, 72], [92, 72], [64, 88], [48, 104], [80, 104]] as const) disc(a, x, y, 4, CANDY);
      a.start(64, 20);
      a.star(64, 36); a.star(40, 56); a.star(88, 56); a.star(64, 72); a.star(30, 94); a.star(98, 94);
      a.exitAt(90, 56);
    },
  },
  {
    name: 'Ice Rink', par: 45,
    hint: 'The rink wall is ice with four gaps. Slide round the inside for three stars, then out for the rest.',
    talk: {
      rose: 'Twirl, Glimmer! Twirl!',
      ivy: 'Four gaps in the rink. Line up before you slide.',
      glimmer: "Round and round and round... I'm getting dizzy already.", mood: 'dizzy',
    },
    build(a) {
      a.polar(46, 62, 60, 120, SNOW);
      ring(a, 38, 42, ICE, [37, 53], [127, 143], [217, 233], [307, 323]);
      a.rect(40, 74, 88, 78, ICE);
      a.start(64, 30);
      a.star(52, 66); a.star(76, 66); a.star(64, 48);
      a.starAt(0, 52); a.starAt(180, 52); a.starAt(90, 52);
      a.exitAt(-90, 54);
    },
  },
  {
    name: 'Sugar Slide', par: 60,
    hint: 'Icy slides zigzag down to a soft snowdrift. Glimmer picks up speed fast on ice: watch for the red glow!',
    talk: {
      rose: 'Whee! Can I go next?',
      ivy: 'Ice is fast. Watch for the bounce at the bottom.',
      glimmer: 'A sugar slide! The sweetest way down.', mood: 'happy',
    },
    build(a) {
      line(a, 10, 34, 90, 50, 4, ICE);
      line(a, 122, 62, 38, 78, 4, WALL);
      line(a, 10, 90, 90, 104, 4, ICE);
      disc(a, 112, 48, 3, CANDY);
      a.polar(50, 62, 60, 120, SNOW);
      a.start(30, 26);
      a.star(64, 24); a.star(100, 40); a.star(24, 80); a.star(100, 96); a.star(44, 112);
      a.exitAt(90, 56);
    },
  },
  {
    name: 'Lollipop Grove', par: 65,
    hint: 'Lollipops on tall sticks. Their round tops are bouncy: land gently to grab the stars above them.',
    talk: {
      rose: 'A whole grove of lollipops!',
      ivy: 'The tops are candy. They will bounce you off.',
      glimmer: 'Lollipops taller than me! This is the best workshop ever.', mood: 'love',
    },
    build(a) {
      a.rect(22, 20, 42, 26, SNOW); a.rect(86, 20, 106, 26, SNOW);
      for (const [x, y] of [[36, 72], [64, 58], [92, 72]] as const) {
        a.rect(x - 1, y + 7, x + 1, 128, WALL);
        disc(a, x, y, 7, CANDY);
      }
      a.start(64, 22);
      a.star(36, 58); a.star(64, 44); a.star(92, 58); a.star(50, 98); a.star(78, 98);
      a.exitAt(-90, 56);
    },
  },
  {
    name: 'Toy Conveyor', par: 50,
    hint: 'Icy shelves, like conveyor belts, each ending in a candy cap that throws you back. Stars wait at the far ends.',
    talk: {
      rose: 'Toys coming down the line!',
      ivy: 'The candy caps bounce you back the way you came.',
      glimmer: 'Am I a toy now? I feel like a very shiny toy.', mood: 'wow',
    },
    build(a) {
      a.rect(20, 36, 84, 40, ICE); a.rect(84, 30, 88, 40, CANDY);
      a.rect(44, 60, 108, 64, ICE); a.rect(40, 54, 44, 64, CANDY);
      a.rect(20, 84, 84, 88, ICE); a.rect(84, 78, 88, 88, CANDY);
      a.start(50, 24);
      a.star(28, 30); a.star(108, 28); a.star(100, 54); a.star(28, 78); a.star(64, 108);
      a.exitAt(90, 56);
    },
  },
  {
    name: 'Bouncy Castle', par: 30,
    hint: 'The whole rim is candy: every touch of the glass bounces you back in. The wreath is on the castle roof.',
    talk: {
      rose: 'Shoes off for the bouncy castle!',
      ivy: 'The edge bounces. Small turns keep you in control.',
      glimmer: 'Boing! Boing! I could do this all day!', mood: 'happy',
    },
    build(a) {
      ring(a, 57, 63, CANDY);
      a.rect(48, 60, 80, 92, WALL);
      a.rect(44, 48, 52, 60, WALL); a.rect(76, 48, 84, 60, WALL);
      a.start(64, 24);
      starRing(a, 6, 49, 0);
      a.exit(64, 53);
    },
  },
  {
    name: 'Gumdrop Hills', par: 55,
    hint: 'Three snowy hills with gumdrops on top. Stars are buried inside the hills.',
    talk: {
      rose: 'Gumdrops! Save me a green one.',
      ivy: 'Dig into each hill. Shake if Glimmer gets stuck.',
      glimmer: 'Snow hills AND sweets? Someone here knows me well.', mood: 'love',
    },
    build(a) {
      disc(a, 34, 100, 20, SNOW); disc(a, 94, 100, 20, SNOW); disc(a, 64, 112, 18, SNOW);
      disc(a, 34, 76, 4, CANDY); disc(a, 94, 76, 4, CANDY);
      a.start(64, 30);
      a.star(34, 100); a.star(94, 100); a.star(64, 110); a.star(64, 60); a.star(20, 60);
      a.exitAt(-90, 56);
    },
  },
  {
    name: 'Ribbon Stripes', par: 45,
    hint: 'Three rows of ribbon with gaps just wide enough for Glimmer. Find the gaps to drop through.',
    talk: {
      rose: 'Like a parcel all tied up!',
      ivy: 'The gaps are narrow. Line up, then drop.',
      glimmer: 'Ribbons! I am basically a present now.', mood: 'happy',
    },
    build(a) {
      a.rect(30, 20, 98, 30, SNOW);
      for (const [y, x0] of [[36, 2], [60, 11], [84, 2]] as const) {
        for (let x = x0, k = 0; x < 128; x += 18, k++) a.rect(x, y, x + 10, y + 4, k % 2 ? ICE : WALL);
      }
      a.start(64, 14);
      a.star(24, 48); a.star(100, 48); a.star(64, 72); a.star(30, 96); a.star(98, 96); a.star(40, 24);
      a.exitAt(90, 56);
    },
  },
  {
    name: 'Nutcracker March', par: 55,
    hint: 'Four nutcracker soldiers stand guard with candy hats. Stars hide between them under the snow.',
    talk: {
      rose: 'Left, right, left! Look at them march.',
      ivy: 'The hats are bouncy. You can pass under the soldiers too.',
      glimmer: 'Ten-hut! Glimmer reporting for duty!', mood: 'happy',
    },
    build(a) {
      a.rect(20, 24, 108, 32, SNOW);
      for (const x of [28, 50, 72, 94]) { a.rect(x, 56, x + 6, 100, WALL); a.rect(x - 1, 48, x + 7, 56, CANDY); }
      a.start(40, 16);
      a.star(42, 78); a.star(64, 78); a.star(86, 78); a.star(64, 36); a.star(64, 110);
      a.exitAt(180, 56);
    },
  },
  {
    name: 'Workshop Floor', par: 55,
    hint: 'The end of the workshop: ice, candy, snow, holly and a gingerbread box with a star inside. Smash in!',
    talk: {
      rose: 'The whole workshop at once!',
      ivy: 'The star in the box: hit it hard to break in.',
      glimmer: 'This is where all the toys get made! Including... me?', mood: 'wow',
    },
    build(a) {
      a.rect(78, 60, 98, 69, SNOW);
      a.rect(14, 44, 70, 48, ICE); a.rect(70, 40, 74, 48, CANDY);
      a.rect(58, 72, 116, 76, WALL); a.rect(80, 69, 96, 72, HOLLY);
      a.rect(24, 84, 48, 88, GINGER); a.rect(24, 84, 27, 104, GINGER); a.rect(45, 84, 48, 104, GINGER); a.rect(24, 101, 48, 104, GINGER);
      disc(a, 64, 100, 4, CANDY);
      a.start(50, 30);
      a.star(36, 94); a.star(88, 64); a.star(24, 36); a.star(104, 84); a.star(64, 22);
      a.exitAt(90, 56);
    },
  },
];
