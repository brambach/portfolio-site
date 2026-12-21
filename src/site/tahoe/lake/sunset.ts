// A bank of fine shafts under the cloud deck. Cache the attenuation map
// once per camera so the foreground can pass in front without redrawing it.
export function shafts(night:boolean) {
  const map = document.createElement('canvas');
  map.width = 720;
  map.height = 180;
  const ctx = map.getContext('2d')!;
  const image = ctx.createImageData(map.width,map.height);
  const pixels = image.data;
  for (let y=0; y<map.height; y++) {
    const depth = y/map.height;
    const falloff = Math.sin(Math.PI*depth)**1.4;
    for (let x=0; x<map.width; x++) {
      const i = 4*(y*map.width+x);
      const angle = Math.atan2(x-map.width*.65,y+20);
      const cloud = .49+.21*Math.cos(angle*11)+.18*Math.sin(angle*28)+.12*Math.cos(angle*49);
      const beam = Math.max(0,cloud)*Math.exp(-1.45*(angle+.45)**2);
      pixels[i] = night ? 157 : 255;
      pixels[i+1] = night ? 202 : 229;
      pixels[i+2] = night ? 255 : 166;
      pixels[i+3] = (night ? 24 : 51)*beam*falloff;
    }
  }
  ctx.putImageData(image,0,0);
  return map;
}
