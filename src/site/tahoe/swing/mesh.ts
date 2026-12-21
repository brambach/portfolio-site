import { add, cross, mix, sub, unit, up, type V, type Swing } from './pose';

export type Section = [centre: V, radius: number, depth?: number];
export type Surface = (tint: number, across: V, ...sections: Section[]) => void;

const ink = 0x132944, blue = 0x295175, skin = 0xb95932, shadow = 0x492327;
const cotton = 0xffeabe, light = 0xfff4d5, amber = 0xf36523, pine = 0x17615a;

// Loft the clothes between cross sections of the moving skeleton. The
// shoulder line and belt can turn independently during the downswing.
export function tailor(p: Swing, surface: Surface) {
  const {legs,arms,hips,shoulder,head,headFront,headUp,headSide} = p;
  const belt = unit(sub(legs[1].hip, legs[0].hip));
  const across = unit(sub(arms[1].shoulder, arms[0].shoulder));
  const spine = unit(sub(shoulder,hips));
  const waist = mix(hips,shoulder,.15);
  const middle = mix(hips,shoulder,.54);
  function oval(color:number, pos:V, axis:V, side:V, height:number, width:number, depth=width) {
    surface(color, side, [add(pos,axis,-height),1], [add(pos,axis,-height*.69),width*.74,depth*.74],
      [pos,width,depth], [add(pos,axis,height*.72),width*.71,depth*.71],[add(pos,axis,height),1]);
  }

  for (const {hip,knee,ankle,heel,toe} of legs) {
    const shin = unit(sub(knee,ankle));
    const sole = unit(sub(toe,heel));
    const side = unit(cross(up,sole));
    const lift = unit(cross(sole,side));
    const foot = add(mix(heel,toe),lift,-24);
    surface(ink,belt,[add(ankle,shin,-18),59,67],[add(ankle,shin,9),71,76],
      [add(ankle,shin,17),61,63],[add(ankle,shin,42),65,72],[mix(ankle,knee,.6),76,86],
      [mix(ankle,knee,.91),73,81],[add(knee,shin,-17),78,79],[knee,76,91],
      [mix(knee,hip,.12),82,86],[mix(knee,hip,.74),106,119],[hip,108,132],[add(hip,up,92),82,105]);
    // The heel rises much farther than the ankle during the follow-through.
    const instep = add(foot,sole,-58);
    surface(light,side,[instep,44,39],[mix(instep,ankle),43,45],[add(ankle,shin,23),43,41]);
    surface(cotton,side,[add(foot,sole,-129),3],[add(foot,sole,-109),47,47],[add(foot,sole,-39),54,52],
      [add(foot,sole,63),60,37],[add(foot,sole,121),48,30],[add(foot,sole,146),3]);
    surface(ink,side,[add(foot,lift,-43),55,132],[add(foot,lift,-32),62,143],[add(foot,lift,-23),60,138]);
    surface(amber,side,[add(foot,lift,-25),61,144],[add(foot,lift,-19),62,144]);
    oval(pine,add(foot,sole,8),sole,side,22,62,45);
  }
  surface(ink,belt,[add(hips,up,-126),48,65],[add(hips,up,-65),176,128],[hips,190,142],[waist,162,119]);
  surface(shadow,belt,[add(waist,spine,-31),170,129],[add(waist,spine,12),166,128]);
  const forward = unit(cross(belt,spine));
  const buckle = add(waist,forward,127);
  surface(0xc8913f,belt,[add(buckle,spine,-28),34,8],[add(buckle,spine,7),34,8]);
  surface(cotton,belt,[waist,161,124],[add(waist,spine,17),182,145],[add(waist,spine,38),173,128],
    [add(waist,spine,52),182,135],[middle,183,145]);
  surface(cotton,across,[add(middle,spine,-35),174,139],[middle,189,149],
    [add(shoulder,spine,-127),204,154],[add(shoulder,spine,-62),215,140],
    [add(shoulder,spine,-8),181,104],[add(shoulder,spine,24),78,90]);
  surface(skin,across,[add(shoulder,up,-48),78],[add(head,headUp,-55),66]);
  surface(pine,across,[add(shoulder,spine,-18),115,117],[add(shoulder,spine,41),88,89],[add(shoulder,spine,49),69,66]);
  surface(cotton,across,[add(shoulder,spine,18),101,104],[add(shoulder,spine,29),98,99]);

  const chin = add(add(head,headUp,-111),headFront,44);
  surface(skin,headSide,[chin,41,44],[add(head,headUp,-77),74,87],
    [add(head,headUp,-20),87,102],[add(head,headUp,66),91,98],[add(head,headUp,107),50]);
  oval(shadow,add(head,headFront,-44),headUp,headSide,100,89,80);
  oval(skin,add(add(head,headFront,98),headUp,-36),headUp,headSide,29,16,21);
  for(const side of [-1,1]) oval(skin,add(head,headSide,side*86),headUp,headFront,31,22,16);
  // Sport sunglasses, cap, brim and top button.
  oval(ink,add(head,headFront,61),headUp,headSide,27,92,51);
  const hat = add(head,headUp,38);
  surface(amber,headSide,[add(hat,headUp,-14),108,127],[hat,110,123],[add(hat,headUp,56),95,113],
    [add(hat,headUp,84),68,80],[add(hat,headUp,96),6]);
  oval(ink,add(hat,headUp,95),headUp,headSide,7,16);
  const bill = add(add(hat,headFront,131),headUp,-8);
  oval(ink,bill,headUp,headSide,10,101,87);
  oval(amber,add(bill,headUp,6),headUp,headSide,9,101,88);
  oval(cotton,add(add(hat,headFront,118),headUp,21),headUp,headSide,21,20,7);

  for(const [i,{shoulder:a,elbow:b,hand:d}] of arms.entries()) {
    const sleeve = unit(sub(b,a)), forearm = unit(sub(d,b));
    const side = unit(cross(sleeve,forearm));
    const edge = mix(a,b,.6);
    surface(skin,side,[mix(a,b,.33),66],[mix(a,b,.76),59],[b,50],[mix(b,d,.28),56],[mix(b,d,.78),34],[d,31]);
    surface(cotton,side,[add(a,sleeve,-68),5],[add(a,sleeve,-42),66],[a,92],[mix(a,b,.23),88],[edge,77]);
    surface(pine,side,[add(edge,sleeve,-21),79],[edge,79],[add(edge,sleeve,4),69]);
    surface(light,side,[add(edge,sleeve,-14),80],[add(edge,sleeve,-7),80]);
    surface(i ? cotton : ink,side,[mix(b,d,.69),42],[mix(b,d,.81),41]);
    oval(i ? light : skin,d,p.direction,side,62,46,50);
    oval(i ? cotton : skin,add(d,side,33),p.direction,side,54,20);
  }
  const {grip,direction,tip} = p;
  surface(ink,up,[add(grip,direction,-152),18],[add(grip,direction,153),12]);
  surface(0x7998ae,up,[add(grip,direction,145),11],[tip,9]);
  const loft = unit(cross(direction,[0,0,1]));
  oval(ink,add(tip,loft,-19),direction,loft,29,60,54);
  oval(blue,add(add(tip,loft,-19),direction,14),direction,loft,20,57,52);
}
