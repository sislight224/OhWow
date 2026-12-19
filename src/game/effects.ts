import type { Vec } from '../core/types';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
type Point = Vec & { time: number };

function sparkle(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, d = i % 2 ? r * .25 : r;
    g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.closePath(); g.fill();
}

class Trail {
  points: Point[] = [];
  add(x: number, y: number, time: number) {
    if (reduced.matches) return;
    const last = this.points[this.points.length - 1];
    if (last && time - last.time < .008) return;
    this.points.push({ x, y, time });
    if (this.points.length > 48) this.points.shift();
  }

  draw(g: CanvasRenderingContext2D, now: number, width: number) {
    while (this.points.length && now - this.points[0]!.time > .42) this.points.shift();
    g.save();
    g.lineCap = 'round';
    g.globalCompositeOperation = 'lighter';
    for (let i = 1; i < this.points.length; i++) {
      const a = this.points[i-1]!, b = this.points[i]!;
      const age = (now - b.time) / .42, fade = 1 - age;
      const speed = Math.min(1, Math.hypot(b.x-a.x,b.y-a.y) / width * 3);
      if (speed < .04 || b.time - a.time > .08) continue;
      g.beginPath(); g.moveTo(a.x,a.y); g.lineTo(b.x,b.y);
      g.strokeStyle = '#55dbff'; g.globalAlpha = speed * fade * .27;
      g.lineWidth = width * fade; g.stroke();
      g.strokeStyle = '#ffe6a1'; g.globalAlpha = speed * fade * .78;
      g.lineWidth *= .32; g.stroke();
      const seed = Math.floor(b.time * 1000);
      if (seed % 3 === 0) {
        g.fillStyle = seed % 2 ? '#fff5ac' : '#99eeff';
        sparkle(g,b.x + Math.sin(seed)*age*width*2,b.y + Math.cos(seed)*age*width*2,width*.48*fade);
      }
    }
    g.restore();
  }
}

export const ballTrail = new Trail();
const pointer = new Trail();
const lobby = document.createElement('canvas');
lobby.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:1';
lobby.setAttribute('aria-hidden','true');
const menu = document.getElementById('oMenu')!;
menu.append(lobby);
menu.addEventListener('pointermove', e => pointer.add(e.clientX,e.clientY,performance.now()/1000));

export function atmosphere(g: CanvasRenderingContext2D, w: number, h: number, t: number, menuMode: boolean) {
  if (menuMode) {
    if (lobby.width !== w || lobby.height !== h) {
      lobby.width = w; lobby.height = h;
    }
    g = lobby.getContext('2d')!;
    g.clearRect(0,0,w,h);
  }
  if (reduced.matches) return;
  g.save();
  const count = Math.min(150, Math.ceil(w*h/8500));
  for (let i=0; i<count; i++) {
    const z = (i* .618034) % 1;
    const x = (z*w + 22*Math.sin(t*.65+i)) ;
    const y = (i*173.71 + t*(12+32*(i%7)/7)) % (h+16) - 8;
    const light = i%5 === 0;
    g.globalAlpha = (.45+.28*Math.sin(i+t*2)) * (menuMode ? .62 : 1);
    g.fillStyle = light ? '#ffe39b' : '#e3faff';
    if (light) sparkle(g,x,y,3+i%4);
    else { g.beginPath(); g.arc(x,y,.7+(i%4)*.45,0,Math.PI*2); g.fill(); }
  }
  if (menuMode) {
    // Two shooting stars frame the level collection.
    for(let k=0;k<2;k++) {
      const phase = (t+k*4)%8;
      if (phase>2.2) continue;
      const x = w*(phase*.67-.2), y = h*(k ? .94 : .06)+12*Math.sin(phase*4);
      const glow = g.createLinearGradient(x-135,y,x,y);
      glow.addColorStop(0,'#ffd77800'); glow.addColorStop(1,'#ffedb0');
      g.globalAlpha=.76; g.fillStyle=glow;
      g.beginPath(); g.moveTo(x-135,y+7); g.lineTo(x,y-2); g.lineTo(x,y+2); g.fill();
      g.fillStyle='#fff8cd'; sparkle(g,x,y,10);
    }
    pointer.draw(g,performance.now()/1000,7);
  }
  g.restore();
}
