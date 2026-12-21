import { add, camera, cross, sub, unit, type V, type Swing } from './pose';
import { tailor } from './mesh';

// Orthographic rasterizer for the small print. Only the golfer is shaded,
// with a depth buffer to resolve hands, club and overlapping folds correctly.
// This also works on phones and in webviews without a WebGL context.
const width = 1520, height = 1080;
const facets = 16;
const sin = Array.from({length:facets},(_,i)=>Math.sin(i*Math.PI*2/facets));
const cos = Array.from({length:facets},(_,i)=>Math.cos(i*Math.PI*2/facets));

export function renderer(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d');
  if (!c) return;
  canvas.width = width;
  canvas.height = height;
  const image = c.createImageData(width,height);
  const ink = new Uint32Array(image.data.buffer);
  const z = new Float32Array(ink.length);
  function triangle(a:V,b:V,d:V,tint:number) {
    const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2];
    const vx = d[0]-a[0], vy = d[1]-a[1], vz = d[2]-a[2];
    const area = ux*vy-uy*vx;
    if (Math.abs(area)<.01) return;
    const nx = (uy*vz-uz*vy)/area, ny = (uz*vx-ux*vz)/area;
    const norm = 1/Math.sqrt(1+nx*nx+ny*ny);
    const sun = (nx*.74-ny*.53+.35)*norm;
    const warm = Math.max(0,.47+sun*.73);
    const rim = Math.max(0,1-2.1*norm);
    const r = Math.min(255,(tint>>16)*warm+10+rim*83);
    const g = Math.min(255,(tint>>8&255)*warm+26+rim*58);
    const blue = Math.min(255,(tint&255)*warm+45-warm*23+rim*34);
    const color = (255<<24)|(blue<<16)|(g<<8)|r;
    const left = Math.max(0,Math.floor(Math.min(a[0],b[0],d[0])));
    const right = Math.min(width-1,Math.ceil(Math.max(a[0],b[0],d[0])));
    const top = Math.max(0,Math.floor(Math.min(a[1],b[1],d[1])));
    const bottom = Math.min(height-1,Math.ceil(Math.max(a[1],b[1],d[1])));
    const dx = vy/area, dy = -uy/area;
    for (let y=top;y<=bottom;y++) {
      let u = (left-a[0])*dx-(y-a[1])*vx/area;
      let v = (left-a[0])*dy+(y-a[1])*ux/area;
      for (let x=left,i=width*y+left;x<=right;x++,i++,u+=dx,v+=dy) {
        if (u<0 || v<0 || u+v>1) continue;
        const depth = a[2]+u*uz+v*vz;
        if (depth>z[i]) { z[i]=depth; ink[i]=color; }
      }
    }
  }

  return (p:Swing,angle:number) => {
    const project = camera(angle);
    ink.fill(0);
    z.fill(-Infinity);
    tailor(p,(tint,across,...sections)=>{
      let last: V[] | undefined;
      for (let i=0;i<sections.length;i++) {
        const [center,w,h=w] = sections[i];
        const along = sub(sections[Math.min(sections.length-1,i+1)][0],sections[Math.max(0,i-1)][0]);
        const front = unit(cross(across,along)), side = unit(cross(along,front));
        const ring:V[] = [];
        for (let k=0;k<facets;k++) {
          const [x,y,d] = project(add(add(center,side,w*cos[k]),front,h*sin[k]));
          ring.push([2*x,2*y,.368*d]);
        }
        if (last) {
          for (let k=0;k<facets;k++) {
            const j = (k+1)%facets;
            triangle(last[k],last[j],ring[k],tint);
            triangle(ring[k],last[j],ring[j],tint);
          }
        }
        last = ring;
      }
    });
    c.putImageData(image,0,0);
  };
}
