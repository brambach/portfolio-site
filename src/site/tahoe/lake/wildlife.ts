import { clamp, soft } from '../../avenue/feel';

type Pen = CanvasRenderingContext2D;
const { sin, PI } = Math;
const turn = PI * 2;

// Fixed positions keep the print still between wing beats and gusts.
const seed = (i: number) => Math.abs(sin(97.24 * i + 1.8) * 7919) % 1;

export function stars(c: Pen, t: number, lift: number, x: number) {
  c.save();
  c.translate(-x*4, lift);
  c.fillStyle = '#fff3d4';
  for (let i = 0; i < 178; i++) {
    const size = .7 + seed(i+848)**4 * 2;
    c.globalAlpha = .58 + .32*sin(t*1.6 + i);
    c.fillRect(seed(i)*1660 - 36, seed(i+240)*370, size, size);
  }
  const phase = (t + 12) % 15;
  if (phase < 1) {
    c.translate(1290-460*phase, 98+165*phase);
    c.rotate(-.345);
    c.globalAlpha = Math.sin(phase*PI);
    const trail = c.createLinearGradient(0,0,156,0);
    trail.addColorStop(0, '#fff6df');
    trail.addColorStop(1, '#fff6df00');
    c.fillStyle = trail;
    c.fillRect(0, 0, 156, 1.8);
  }
  c.restore();
}

export function flock(c: Pen, t: number, travel: number) {
  const phase = ((t + 8) % 48) / 48;
  const x = 1500 - phase * 1900;
  c.save();
  c.fillStyle = '#182c42';
  c.globalAlpha = .92 * soft(phase * 14);
  for (let i = 0; i < 7; i++) {
    const side = i % 2 ? 1 : -1;
    const beat = t + i * .24;
    const flap = .34 + .83 * sin(beat * 10) * soft(sin(beat * 1.33) + .23);
    const wing = 8 * flap;
    const spread = 13 - 3 * Math.abs(flap);
    c.save();
    const depth = 1 / (1 - travel*.86);
    c.translate(900 + (x - 900 + i * 26 + 5*sin(beat))*depth,
      392 + (side*i*8 - sin(phase * 8)*24 - 62 + 9*sin(beat*.8))*depth - travel*165);
    c.rotate(.12 * sin(beat * .8));
    const size = (.65 + seed(i) * .53) * depth;
    c.scale(size, size);
    c.beginPath();
    c.moveTo(-spread, -wing);
    c.quadraticCurveTo(-4, -wing*.84 - 2, 0, -1);
    c.quadraticCurveTo(4, -wing - 3, spread, -wing*.94);
    c.quadraticCurveTo(4, -wing*.85, 1, 1.3);
    c.lineTo(-1, 1.5);
    c.quadraticCurveTo(-5, -wing*.65, -spread, -wing);
    c.fill();
    c.restore();
  }
  c.restore();
}

export function breeze(c: Pen, t: number, x: number, y: number, travel: number) {
  c.save();
  c.fillStyle = '#fff4bd';
  for (let i = 0; i < 64; i++) {
    const z = seed(i+32);
    const u = (2100 + seed(i) * 2100 + t * (16 + 45*z) + x * 170 * z + 90*sin(i + t*.4)) % 2100;
    const v = seed(i+704)*440 + 442 + y*112*z + 56*sin(t*(.5 + z*.3) + i) + 65*travel;
    c.globalAlpha = (.44 + .38*sin(i + t*1.8)) * (1-travel);
    c.beginPath();
    c.arc(1780 - u, v, .45 + z**3 * 2.3, 0, turn);
    c.fill();
  }
  c.restore();
}

export type Skip = {x: number; y: number; time: number};

export function ripples(c: Pen, skips: Skip[], t: number) {
  c.save();
  c.lineWidth = 1.1;
  c.strokeStyle = '#fff6d6';
  c.fillStyle = '#fff8db';
  for (const skip of skips) {
    for (let i = 0; i < 3; i++) {
      const age = t - skip.time - i*.3;
      if (age <= 0 || age > 2.2) continue;
      const x = skip.x + i * (43 - 5*i), y = skip.y - i * 9;
      for (let j = 0; j < 3; j++) {
        const a = age - j * .17;
        if (a < 0) continue;
        const r = Math.sqrt(a) * (47 - i * 7);
        c.globalAlpha = (1 - a/2.2) ** 2;
        c.beginPath();
        c.ellipse(x, y, r, .2*r, 0, 0, turn);
        c.stroke();
      }
      c.globalAlpha = clamp(1 - age*2.1);
      for (let j = 0; j < 12; j++) {
        const h = age * (105 + seed(j)*76 - 352*age);
        if (h > 0) c.fillRect(x + (seed(j+15)-.5) * age * 92, y-h, 1.4, 2.5);
      }
    }
  }
  c.restore();
}

// A little wooden sloop, broad reaching across the reflection.
const sail = typeof Path2D !== 'undefined' && new Path2D('M-2 -32 Q-9 -13 -19 -6 Q-8 -8 -2 -5Z');
const jib = typeof Path2D !== 'undefined' && new Path2D('M1 -29 Q4 -14 15 -7 L1 -6Z');
const hull = typeof Path2D !== 'undefined' && new Path2D('M-19 -4 Q-2 -2 19 -5 L13 0 H-14Z');

export function boat(c: Pen, t: number, travel: number) {
  const phase = (t + 44) % 119;
  const x = 408 + phase * 10.6, y = 656 + phase * .4;
  if (x > 1610 || x < 430) return;
  c.save();
  c.translate(x, y + 18*travel);
  c.scale(1+travel*.4,1+travel*.4);
  c.fillStyle = '#fdf0cf';
  for (let i = 0; i < 58; i++) {
    const age = (i + t * 6) % 58 / 58;
    c.globalAlpha = (1-age) ** 1.6 * .94;
    c.fillRect(-4 - age * 145, .5 + age * (i % 2 === 0 ? 6 : -19) + sin(i*27), 2+seed(i)*7, .9);
  }
  for (let i = 1; i < 15; i++) {
    c.globalAlpha = (1 - i / 15) * .42;
    c.fillRect(-13+i+sin(t*3+i*7)*3, i*1.4, 26-i*1.8, .96);
  }
  c.globalAlpha = 1;
  c.translate(0, sin(t*2.6)*.7);
  c.rotate(-.04 + .05*sin(t*1.9));
  c.fillStyle = '#162e46';
  if (hull) c.fill(hull);
  c.fillRect(-1,-35,1,32);
  c.fillStyle = '#fff6da';
  if (sail) c.fill(sail);
  if (jib) c.fill(jib);
  c.fillRect(-18, -4, 33, 1);
  c.fillStyle = '#c9532c';
  c.fillRect(-7, -35, 7, 2);
  c.restore();
}

export function glitter(c: Pen, t: number, center: number, night: boolean) {
  c.save();
  c.fillStyle = night ? '#d5efff' : '#fff2b6';
  for (let i = 0; i < 330; i++) {
    const d = seed(i) ** 2, y = 624 + d * 353;
    const intensity = sin(i * 76.4 + t*(1.87+seed(i+341)*3));
    if (intensity < .35) continue;
    const w = (1+d*2) * seed(i+807) * 9;
    const x = center + (seed(i+912) + seed(i+479) - 1) * (185 + 218*d) + 5*sin(y+t*1.7);
    const offAxis = (x-center)/(65+d*130);
    const specular = Math.exp(-offAxis*offAxis);
    const length = w*(1.1+specular*1.6);
    c.globalAlpha = (intensity - .35) * (1 + .46*specular);
    c.fillRect(x-length/2, y, length, .6 + d*1.4);
    if (intensity > .9 && i%9 === 0) {
      const r = 3 + d * 6;
      c.globalAlpha *= (intensity-.9)*10;
      c.fillRect(x-.6, y-r, 1.2, 2*r);
      c.fillRect(x-r, y, 2*r, 1.1);
    }
  }
  c.restore();
}
