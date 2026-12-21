import { ShaderMaterial, type MeshStandardMaterial } from 'three';

// Scatter a little of the key across the terminator. Thin skin transmits
// more red than the pale diffuse yarn of the polo.
export function wrapLight(material: MeshStandardMaterial, amount: { value: number }, skin: boolean) {
  material.customProgramCacheKey = () => skin ? 'skin' : 'knit';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.wrapStrength = amount;
    shader.fragmentShader = 'uniform float wrapStrength;\n' + shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `
      #include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        float incidence = dot(normal, directionalLights[0].direction);
        float wrap = max(0., (incidence + .46) / 1.46) - max(0., incidence);
        vec3 scatter = ${skin ? 'vec3(1.,.41,.23)' : 'vec3(.42,.33,.24)'};
        reflectedLight.directDiffuse += RECIPROCAL_PI * wrapStrength * scatter * diffuseColor.rgb
          * directionalLights[0].color * wrap;
      #endif
      `,
    );
  };
}

const vertex = `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying float height;
  #ifdef STROBE
    attribute float segment;
    uniform mat4 frames[18];
    uniform float movement[18];
    uniform float cinematic;
    varying float energy;
  #endif
  void main(){
    vec4 p=vec4(position,1.);
    vec3 n=normal;
    #ifdef STROBE
      int i=int(segment);
      mat4 rig=frames[i];
      p=rig*p;
      // The rig only stretches along local Y. Apply its inverse transpose.
      n.y/=mix(1.,max(dot(rig[1].xyz,rig[1].xyz),.0001),cinematic);
      n=mat3(rig)*n;
      energy=movement[i];
    #endif
    height=(modelMatrix*p).y;
    vec4 eye=modelViewMatrix*p;
    vNormal=normalMatrix*n;
    vViewDir=isOrthographic ? vec3(0.,0.,1.) : -eye.xyz;
    gl_Position=projectionMatrix*eye;
  }
`;

const fragment = `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying float height;
  uniform float strength;
  uniform float night;
  uniform float golden;
  uniform float cinematic;
  #ifdef STROBE
    varying float energy;
  #endif
  void main() {
    vec3 n = normalize(vNormal);
    float grazing = clamp(1. - abs(dot(n,normalize(vViewDir))),0.,1.);
    const float F0 = .042;
    float schlick = F0 + (1. - F0) * pow(grazing, 4.2);
    float fresnel = mix(pow(grazing,2.35),schlick,cinematic);
    float sunward = smoothstep(-.45,.76,dot(n,normalize(vec3(-.72,.69,.16))));
    vec3 rim=mix(vec3(.008,.051,.04),vec3(.64,.82,.89),night);
    vec3 gold=mix(vec3(.84,.235,.027),vec3(1.,.79,.31),sunward);
    #ifdef STROBE
      vec3 amber=mix(vec3(.58,.142,.015),vec3(.32,.071,.007),fresnel);
      vec3 rgb=mix(amber, gold, night);
      float alpha=energy*(.20+.80*sqrt(fresnel));
      // A thin traveling specular line on the fastest surfaces. Anchor
      // it to the recorded pose so reverse scrubbing retraces the light.
      float flash=smoothstep(.4,1.,sin(height*.014 + 5.*grazing));
      vec3 copper=mix(vec3(.23,.039,.002),vec3(.58,.115,.009),sunward);
      rgb=mix(rgb,mix(copper,gold,.35*flash+.55*fresnel),cinematic);
      float edge=smoothstep(.05,.36,fresnel);
      alpha=mix(alpha,energy*(.29 + .71*edge)*(.86+.14*flash),cinematic);
    #else
      // Lock contours to capture height. Filter the fine edges at small sizes.
      float band=height/42.;
      float aa=max(fwidth(band),.001);
      float contour=(1.-smoothstep(.012,.012+aa,abs(fract(band)-.5)))*(1.-smoothstep(.19,.5,aa));
      float edge=smoothstep(.075,.66,fresnel);
      vec3 ice=mix(vec3(.055,.175,.19),vec3(.6,.76,.79),sunward);
      vec3 rgb=mix(ice,rim,edge);
      float alpha=.19+.68*edge+.072*contour+.08*pow(sunward,5.);
      // The warm reflection rolls off to a fine cyan edge at grazing
      // incidence. Both the sheen and the contours move with the mesh.
      vec3 silver=mix(vec3(.012,.19,.36),vec3(.48,.93,1.),sunward);
      vec3 reflection=mix(gold,silver,smoothstep(.23,.68,schlick));
      vec3 crystal=mix(ice*.64,rim,smoothstep(.043,.14,schlick));
      crystal=mix(crystal,reflection,smoothstep(.07,.29,schlick)*(.49+.51*sunward));
      float highlight=pow(sunward,5.)*(.07+.06*golden);
      float transmission=1.-schlick;
      float opticalAlpha=.26*transmission+.16*contour*transmission+highlight
        +.61*smoothstep(.042,.19,schlick)+.14*schlick;
      rgb=mix(rgb,crystal,cinematic);
      alpha=mix(alpha,min(1.,opticalAlpha),cinematic);
    #endif
    gl_FragColor=vec4(rgb,alpha*strength);
    #include <colorspace_fragment>
  }
`;

export function fresnel(strobe = false) {
  return new ShaderMaterial({
    name: strobe ? 'Amber exposure' : 'Frosted shell',
    defines: strobe ? { STROBE: 1 } : {},
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: { strength: { value: 0 }, night: { value: 0 }, golden: { value: 0 }, cinematic: { value: 0 } },
    vertexShader: vertex,
    fragmentShader: fragment,
  });
}

export function waveMaterial() {
  return new ShaderMaterial({
    name: 'Impact wave',
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: { phase: { value: 0 } },
    vertexShader: `
      varying vec2 floorPoint;
      varying vec3 clipPosition;
      void main() {
        floorPoint=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        clipPosition=gl_Position.xyw;
      }
    `,
    fragmentShader: `
      varying vec2 floorPoint;
      varying vec3 clipPosition;
      uniform float phase;
      void main() {
        float distanceToCenter=length(floorPoint);
        float radius=44.+795.*(1.-pow(1.-phase,2.));
        float d=distanceToCenter-radius;
        float aa=max(1.,fwidth(distanceToCenter));
        float crest=1.-smoothstep(3.,3.+aa,abs(d));
        float halo=exp(-abs(d)*.048);
        float edge=1.-smoothstep(0.,1.,phase);
        vec2 screen=abs(clipPosition.xy/clipPosition.z);
        edge*=1.-smoothstep(.92,1.,max(screen.x,screen.y));
        vec3 tint=mix(vec3(.68,.14,.012),vec3(1.,.64,.18),crest);
        gl_FragColor=vec4(tint,edge*(.72*crest+.23*halo));
        #include <colorspace_fragment>
      }
    `,
  });
}
