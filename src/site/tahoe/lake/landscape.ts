// Keep all geometry in the original print’s coordinates at every screen size.
export const W = 1586, H = 992;
export const sun = { x: 1143, y: 397, r: 34 };

function surface(w: number, h: number, read = false) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext('2d', { willReadFrequently: read })!;
}

/** Whether a picture will really draw. In Safari's engine one that says it's complete still draws nothing while a
 *  decode() of it is running, and the scroll light starts one as the page mounts. Cut from that, the hero has no ridge
 *  and no road, and its lake is black. */
export function drawable(image: HTMLImageElement) {
  if (!image.complete || !image.naturalWidth) return false;
  const c = surface(1, 1, true);
  c.drawImage(image, 0, 0, 1, 1);
  return c.getImageData(0, 0, 1, 1).data[3] > 0;
}

// The dark ink on the sunset plate gives us the individual needles and
// gaps between branches.
const silhouettes = new WeakMap<HTMLImageElement,HTMLCanvasElement>();
export function pineMask(print: HTMLImageElement) {
  const cached = silhouettes.get(print);
  if (cached) return cached;
  const c = surface(W - 1240, 650, true);
  c.drawImage(print, -1240, -120);
  const pixels = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
  const a = pixels.data;
  for (let i = 0; i < a.length; i += 4) {
    const x = 1240 + (i / 4) % pixels.width;
    const y = 120 + Math.floor(i / 4 / pixels.width);
    const red = a[i], blue = a[i+2];
    if (y < 456) {
      a[i+3] = Math.max((220-red)*4, (125-blue)*6);
      if ((x < 1360 && y > 451) || (x < 1270 && y > 364)) a[i+3] = 0;
    } else if (y > 614 && x > 1413 && y > 726 - (x - 1413) * .56) {
      a[i+3] = 255;
    } else {
      a[i+3] = (145 - blue) * 6;
      if (x < 1340 && y < 642 || x < 1305 || y < 556 && x < 1415) a[i+3] = 0;
    }
    if (x < 1380 && y > 707) a[i+3] = 0;
    // The sunlit edge of the trunk and the two dark firs behind it.
    if (y > 470 && y < 725 && x > 1434 + Math.max(0, y - 552) * .18 && x < 1453 + Math.max(0, y - 552) * .24) a[i+3] = 255;
  }
  c.putImageData(pixels, 0, 0);
  silhouettes.set(print,c.canvas);
  return c.canvas;
}

const road = `M0 875 L225 868 329 847 330 834 348 830 366 833 366 842
  496 819 496 806 516 804 530 806 530 814 689 798 689 790 706 788 717 790 717 796
  792 789 811 778 Q837 730 856 725 Q905 711 971 719 Q989 721 994 730 L1016 765
  1022 765 1024 755 1039 755 1041 765 1031 769 1066 777 1109 773 1110 767 1120 767
  1121 772 1176 767 1177 761 1189 761 1190 765 1242 761 1243 756 1254 756 1255 760
  1305 755 1306 750 1398 740 1414 750 1437 718 1480 693 1530 673 1586 622 V992 H0Z`;

const points = `M0 608 L111 604 220 617 330 638 392 661 427 657 575 667
  628 658 686 670 743 681 817 695 834 707 491 708 510 715 549 724 577 740 0 749Z`;

function edgeMask(print: HTMLImageElement, y: number, width: number, height: number, path: Path2D) {
  const c = surface(width, height, true);
  c.drawImage(print, 0, -y);
  const pixels = c.getImageData(0, 0, width, height);
  const a = pixels.data;
  for (let i = 0; i < a.length; i += 4) {
    const x = (i / 4) % width;
    const row = y + Math.floor(i / 4 / width);
    if (y === 590) {
      a[i+3] = (158 - a[i+2]) * 10;
      if ((row < 650 && x > 344) || row > 741 || x > 820 || (row > 702 && x > 475)) a[i+3] = 0;
    } else {
      a[i+3] = (143 - a[i+2]) * 7;
      if (x > 229 && x < 1160 || x > 1415 || x < 230 && row < 757 || x > 1300 && row < 733) a[i+3] = 0;
    }
  }
  c.putImageData(pixels, 0, 0);
  c.translate(0, -y);
  c.fill(path);
  return c.canvas;
}

function cut(print: CanvasImageSource, matte: HTMLCanvasElement, x: number, y: number) {
  const c = surface(matte.width, matte.height);
  c.drawImage(print, -x, -y, W, H);
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(matte, 0, 0);
  return c.canvas;
}

// Follow the Sierra crest. The rightmost part continues behind the pine.
const ridge = `M0 525 L54 529 96 519 119 517 151 506 180 514 206 508 242 518 272 523
  328 505 346 508 373 498 401 505 410 501 428 508 443 502 486 511 529 518
  581 501 607 493 626 495 641 488 680 495 704 495 756 506 784 502 815 507
  860 490 884 487 917 497 943 494 953 488 983 478 1003 485 1032 477 1053 463
  1061 467 1080 457 1107 465 1129 470 1148 463 1166 469 1197 453 1220 448
  1230 449 1257 461 1275 458 1326 474 1343 471 1414 487 1455 496 1499 504
  1540 500 1586 493 V622 H956 L950 633 H560 L551 645 H348 L310 633 H0Z`;

function range(print: CanvasImageSource) {
  const c = surface(W, 210);
  c.translate(0, -440);
  c.clip(new Path2D(ridge));
  c.drawImage(print, 0, 0, W, H);
  // Continue the ranges behind the pine along the contour of the ridge.
  // Ease the lower slopes down to meet the water behind the left point.
  for (let x=0; x<350; x++) {
    const extension = Math.min(39,(350-x)*.3);
    c.drawImage(print, x, 547, 1, 87-extension, x, 547, 1, 87);
  }
  c.save();
  c.translate(2824,0);
  c.scale(-1,1);
  c.drawImage(print, 1238,460,174,162,1238,460,174,162);
  c.restore();
  c.clip(new Path2D('M1344 543 L1412 543 1450 554 1502 550 1586 560 V622 H1344Z'));
  c.translate(2688,0);
  c.scale(-1,1);
  c.drawImage(print, 1180,540,164,82,1102,540,242,82);
  return c.canvas;
}

function sky(print: CanvasImageSource) {
  const c = surface(W+180, 585);
  c.drawImage(print, 0, 0, 1096, 445, 0, 0, 1220, 451);
  c.save();
  c.translate(2440,0);
  c.scale(-1,1);
  c.transform(1,-.047,0,1,0,57);
  c.drawImage(print, 530, 0, 566, 40, 669, -32, 551, 33);
  c.drawImage(print, 530, 0, 566, 445, 669, 0, 551, 451);
  c.restore();
  const horizon = c.createLinearGradient(0, 423, 0, 451);
  horizon.addColorStop(0, '#000');
  horizon.addColorStop(1, '#0000');
  c.globalCompositeOperation = 'destination-in';
  c.fillStyle = horizon;
  c.fillRect(0, 0, W+180, 585);
  c.globalCompositeOperation = 'destination-over';
  for (let x = 0; x < W+180; x+=442) {
    c.drawImage(print, 20, 416, 442, 78, x, 423, 442, 162);
  }
  c.drawImage(print, 0, 0, 1090, 440, 0, 0, W+180, 585);
  return c.canvas;
}

// Sample a clear stretch of lake between the pines and the rail. Wrap the
// grain along the waves, then lay the broken column of light on top at runtime.
function lake(print: CanvasImageSource) {
  const source = surface(370, 47, true);
  source.drawImage(print, -242, -752);
  const tex = source.getImageData(0,0,370,47).data;
  const c = surface(W, 450);
  const image = c.createImageData(W, 450);
  const pixels = image.data;
  let seed = 13;
  for (let y = 0; y < 450; y++) {
    const row = Math.floor(90*Math.log(1+y/75));
    const v = row%94 < 47 ? row%94 : 93-row%94;
    const offset = 360 + Math.floor(128*Math.sin(.12*y) + 20*Math.sin(y*.58));
    const light = 1.02 + .11*Math.exp(-y*.02) - .00084*y;
    const line = 3*Math.sin(y*125) + 1.8*Math.cos(.6*y);
    for (let x = 0; x < W; x++) {
      const u = (x+offset)%740;
      const a = (v*370 + (u < 370 ? u : 739-u))*4;
      const i = (y*W + x)*4;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = line + (seed / 4294967296 - .5)*11;
      pixels[i] = tex[a]*light + noise;
      pixels[i+1] = tex[a+1]*light + noise;
      pixels[i+2] = tex[a+2]*light + noise;
      pixels[i+3] = 255;
    }
  }
  c.putImageData(image, 0, 0);
  return c.canvas;
}

// Only keep the warm highlights in the specular reflection. Sample rows in
// both directions so the texture can continue as far as the viewer can see.
function reflection(print: CanvasImageSource) {
  const c = surface(434, 98, true);
  c.drawImage(print, -868, -623);
  const pixels = c.getImageData(0, 0, 434, 98);
  const a = pixels.data;
  for (let i = 0; i < a.length; i += 4) {
    const x = i/4%434;
    const y = Math.floor(i/4/434);
    const fade = Math.min(1, x/85, (434-x)/36, (98-y)/11);
    a[i+3] = Math.max(0, Math.min(255,(a[i]-96)*2.5)) * fade;
  }
  c.putImageData(pixels, 0, 0);
  return c.canvas;
}

export const nextFrame = () => new Promise<number>(resolve => requestAnimationFrame(resolve));

function* develop(print: HTMLImageElement, mask: HTMLImageElement, sample: CanvasImageSource = print) {
  const tree = pineMask(mask);
  yield;
  const foreground = new Path2D(road), peninsula = new Path2D(points);
  const near = edgeMask(mask, 710, W, H - 710, foreground);
  yield;
  const island = edgeMask(mask, 590, 840, 166, peninsula);
  yield;
  const water = lake(sample);
  yield;
  // Upload a canvas to WebGL. Passing the compressed image element directly
  // can trigger another full WebP decode in texSubImage2D during a scroll.
  const buffer = surface(W,H);
  buffer.drawImage(sample,0,0,W,H);
  const plate = buffer.canvas;
  yield;
  return {
    foreground, peninsula,
    print:plate, sky: sky(plate), range: range(plate), water, reflection: reflection(sample),
    island: cut(plate, island, 0, 590),
    tree: cut(plate, tree, 1240, 120),
    road: cut(plate, near, 0, 710),
  };
}

// The hero needs the plate immediately. Develop the footer one layer per frame.
export function landscape(print: HTMLImageElement, mask: HTMLImageElement) {
  const layers = develop(print,mask);
  let part = layers.next();
  while (!part.done) part = layers.next();
  return part.value;
}

export async function prepareNight(print: HTMLImageElement, mask: HTMLImageElement) {
  // Chromium can decode an image element synchronously here. Give the
  // decoder the cached bytes instead so the scroll thread stays free.
  const bitmap = typeof createImageBitmap === 'function'
    ? await fetch(print.currentSrc || print.src,{cache:'force-cache'})
      .then(response => response.blob()).then(blob => createImageBitmap(blob)).catch(() => undefined)
    : undefined;
  try {
    const layers = develop(print,mask,bitmap);
    for (;;) {
      const part = layers.next();
      if (part.done) return part.value;
      await nextFrame();
    }
  } finally {
    bitmap?.close();
  }
}
