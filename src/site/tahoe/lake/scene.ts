import { soft } from '../../avenue/feel';
import { shafts } from './sunset';
import { onImpulse } from './impulse';
import type { createNight } from './night';
import type { createWater } from './water';
import { type landscape, nextFrame, W, H, sun } from './landscape';
import { boat, breeze, flock, glitter, ripples, stars, type Skip } from './wildlife';

type View = { x: number; y: number; travel: number; left: number; rise: number };
export type Print = { night:boolean; art:ReturnType<typeof landscape> };

export function scene(c: CanvasRenderingContext2D, print: Print) {
  const {night,art} = print;
  let water: ReturnType<typeof createWater>;
  let disposed = false, lake: ReturnType<typeof createNight>;
  if (night && window.WebGL2RenderingContext) {
    void import('./night').then(async ({createNight}) => {
      await nextFrame();
      if (!disposed) lake = createNight(art.range,art.island);
    }).catch(() => { /* Keep the painted waves. */ });
  } else if (window.WebGL2RenderingContext) {
    void import('./water').then(({createWater}) => {
      if (!disposed) water = createWater(art.print,art.water,night);
    }).catch(() => { /* Keep the painted waves on devices without float targets. */ });
  }
  const stop = onImpulse(night,({u,v,strength,radius}) => {
    water?.inject(u,v,strength,radius);
    lake?.touch(u*W,621+v*art.water.height,Math.abs(strength));
  });
  function dispose() {
    disposed = true;
    stop();
    water?.dispose();
    lake?.dispose();
  }
  const rays = shafts(night);
  const skips: Skip[] = [];
  let waterX = 0, waterY = 0, zoom = 1;
  let islandX = 0, islandY = 0, pointScale = 1;
  let nearX = 0, nearY = 0, near = 1;
  let simulated = false;

  function carve(x:number, y:number, strength:number) {
    const u = (x-waterX)/zoom, v = (y-waterY)/zoom;
    if (u < 0 || u > W || v <= 622 || v > 621+art.water.height) return false;
    // Invert each layer's camera transform and reuse its painted silhouette.
    // The water texture alone extends behind the island, car and guardrail.
    c.save();
    c.resetTransform();
    const land = c.isPointInPath(art.peninsula,(x-islandX)/pointScale,(y-islandY)/pointScale)
      || c.isPointInPath(art.foreground,(x-nearX)/near,(y-nearY)/near);
    c.restore();
    if (land) return false;
    water?.inject(u/W,(v-621)/art.water.height,strength*soft((v-622)/14),.028);
    // A hand leaves a light wake. A stone gets the whole ring.
    lake?.touch(u,v,strength > .05 ? 1.1 : .26);
    return true;
  }

  function skip(x: number, y: number, time: number) {
    if (!carve(x,y,.105)) return false;
    if (simulated) return true;
    const u = (x-waterX)/zoom, v = (y-waterY)/zoom;
    if (skips.length >= 6) skips.shift();
    skips.push({x: u, y: v, time});
    return true;
  }

  function frame(t: number, view: View) {
    const { x, y, travel, left, rise } = view;
    c.setTransform(c.canvas.width / W, 0, 0, c.canvas.height / H, 0, 0);
    // Project the cut planes through a slowly tightening lens. The pine
    // and road share a contact point, while the distant ridge barely moves.
    const narrow = soft(left/505);
    const lift = night ? -56*narrow : 0;
    const focal = 1 + .035*travel + .004*(x*x+y*y);
    const scaleAt = (distance: number) => focal/(1 - .165*travel/distance);
    const drift = Math.sin(t * .16);
    const sx = sun.x - x*6 - travel*18 - (night ? narrow*26 : 0);
    const sy = sun.y - y*4 - travel*35 + lift + (night ? 132*(1-soft(rise*1.05)) - 12*rise : 0);
    c.drawImage(art.sky, -85+drift*35, lift-25-travel*42-y*8, W+175, 620+travel*48);
    if (night) stars(c,t,lift-travel*42,x);
    const radius = sun.r * scaleAt(9);
    c.save();
    c.translate(sx, sy);
    const aspect = (c.canvas.height * W) / (c.canvas.width * H);
    c.scale(Math.sqrt(aspect),1/Math.sqrt(aspect));
    const glow = c.createRadialGradient(0,0,radius*.8,0,0,radius*7.8);
    glow.addColorStop(0, night ? '#c8e9ff80' : '#ffdb98a1');
    glow.addColorStop(.22, night ? '#a0ceff40' : '#ffb65666');
    glow.addColorStop(1, night ? '#739ffd00' : '#ffb65600');
    c.fillStyle = glow;
    c.fillRect(-290,-290,580,580);
    c.beginPath();
    c.arc(0, 0, radius, 0, Math.PI*2);
    c.clip();
    c.drawImage(art.print, sun.x-34, sun.y-34, 67, 67, -radius,-radius,radius*2,radius*2);
    c.restore();

    zoom = 1.025*scaleAt(3.9);
    waterX = 790*(1-zoom) - x*12 - travel*31;
    waterY = 622*(1-zoom) - y*8 - travel*26 + lift;
    c.save();
    c.translate(waterX, waterY);
    c.scale(zoom, zoom);
    const column = (sx-waterX)/zoom;
    // The near point slides over the lake, so the water has to know where it is to mirror it.
    pointScale = 1.05*scaleAt(1.85);
    islandX = 680*(1-pointScale) - x*24 - travel*56;
    islandY = 665*(1-pointScale) - y*12 - travel*10 + lift;
    const strip = lake?.render({
      time: t, height: 300*zoom*c.canvas.height/H, moon: [column,(sy-waterY)/zoom],
      point: [zoom/pointScale,(waterX-islandX)/pointScale,(waterY-islandY)/pointScale],
    });
    const surface = water?.render(t,column) ?? art.water;
    simulated = !!strip || surface !== art.water;
    c.drawImage(surface,0,621);
    if (strip) c.drawImage(strip,0,621,W,300);
    if (!simulated) {
      c.save();
      for (let i = 0; i < 162; i++) {
        const d = i*1.4+i*i*.009;
        const row = i%92;
        const u = i < 46 ? 2*i : 42 + Math.abs((row % 46) - 23)*2;
        const dx = (2 + d*.04) * Math.sin(t*1.7 + i*3.87) + (i>45 ? Math.sin(i*13)*d*.14 : 0);
        const span = 1 + d*.002;
        c.globalAlpha = Math.max(0,1-d/405);
        c.drawImage(art.reflection,0,u,434,2,column + dx - 286*span,622+d,434*span,1.5+i*.018);
      }
      c.restore();
    }
    if (!strip) glitter(c, t, column, night);
    c.drawImage(art.range, 0, 440);
    if (!night) boat(c, t, travel);
    while (skips[0] && t - skips[0].time > 3) skips.shift();
    ripples(c, skips, t);
    c.restore();

    c.drawImage(rays,sx-936+drift*20,sy-18,1440,340);
    c.save();
    c.translate(islandX,islandY);
    c.scale(pointScale, pointScale);
    c.drawImage(art.island, 0, 590);
    c.restore();

    c.save();
    c.translate(-x*30, lift);
    if (!night) flock(c, t, travel*.27);
    c.restore();

    // A cylindrical bloom spreads horizontally across the focal plane.
    // The near bough occludes it as the camera moves.
    c.save();
    c.translate(sx,sy);
    c.scale(1, .14);
    const veil = c.createRadialGradient(0,0,0,0,0,575);
    veil.addColorStop(0,night ? '#bddcff40' : '#fff4b64f');
    veil.addColorStop(.36,night ? '#8fcaff14' : '#ffe9bc24');
    veil.addColorStop(1,night ? '#9fd5ff00' : '#fff0bc00');
    c.fillStyle = veil;
    c.fillRect(-575,-575,1150,1150);
    c.restore();

    near = 1.086*scaleAt(.83);
    nearX = 840*(1-near) - x*43 + 18*travel;
    nearY = 802*(1-near) - 20*y + lift + travel*104;
    c.save();
    c.translate(nearX,nearY);
    c.scale(near, near);
    const gust = Math.sin(t*1.6) + .5*Math.sin(t*3.3) + .7*Math.sin(t*.7);
    c.save();
    c.translate(0, 752);
    c.transform(1, 0, .007*gust + .009*x, 1, 0, 0);
    c.drawImage(art.tree, 1240, 120-752);
    c.restore();
    c.drawImage(art.road, 0, 710);
    // Raking sunlight catches the glass as you move past it.
    const shine = night ? 0 : soft(1-Math.abs(x-.32)*3);
    if (shine > 0) {
      const glint = c.createRadialGradient(976,728,0,976,728,31);
      glint.addColorStop(0, '#fffdec');
      glint.addColorStop(.16, '#fff0b999');
      glint.addColorStop(1, '#ffaf3200');
      c.globalAlpha = shine;
      c.fillStyle = glint;
      c.fillRect(945,697,62,62);
    }
    c.restore();
    // A bough close to the lens sweeps past much faster than the highway.
    const framing = Math.max(.52, 1 - left/1110);
    const tip = left + (120 - x*100 - 340*travel)*framing;
    if (tip > left) {
      c.save();
      c.translate(tip, 735 - y*83 + gust*4 + lift + travel*170);
      c.rotate(-.31 + .014 * gust);
      c.scale(-1.7*framing,1.7*framing);
      c.drawImage(art.tree, 0,0,252,244, 0,-244,252,244);
      c.restore();
    }
    if (!night) breeze(c, t, x, y, travel);
  }
  return {frame, skip, carve, dispose};
}
