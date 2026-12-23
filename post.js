/* ============================================================
   POST — screen-space pipeline
   Outlines become a real edge pass instead of inverted hulls, so
   the line weight is uniform at any distance and thin limbs stop
   being swallowed by their own shell. Bloom lifts the Waystone
   glows and the sun; SMAA cleans the edges; SSAO is available but
   off by default because it muddies flat toon shading.
   ============================================================ */

const THREE = window.THREE;

export async function makeComposer(renderer, scene, camera) {
  let EffectComposer, RenderPass, OutlinePass, UnrealBloomPass, SMAAPass, OutputPass, SSAOPass, ShaderPass;
  try {
    ({ EffectComposer } = await import('three/addons/postprocessing/EffectComposer.js'));
    ({ RenderPass } = await import('three/addons/postprocessing/RenderPass.js'));
    ({ OutlinePass } = await import('three/addons/postprocessing/OutlinePass.js'));
    ({ UnrealBloomPass } = await import('three/addons/postprocessing/UnrealBloomPass.js'));
    ({ SMAAPass } = await import('three/addons/postprocessing/SMAAPass.js'));
    ({ OutputPass } = await import('three/addons/postprocessing/OutputPass.js'));
    ({ SSAOPass } = await import('three/addons/postprocessing/SSAOPass.js'));
    ({ ShaderPass } = await import('three/addons/postprocessing/ShaderPass.js'));
  } catch (e) {
    console.warn('post-processing unavailable, falling back to direct rendering', e);
    return null;
  }

  const size = new THREE.Vector2();
  renderer.getSize(size);

  const composer = new EffectComposer(renderer);
  /* The extra passes are the expensive part, so cap their resolution —
     but read the cap off the renderer every time, because the quality
     governor moves the base pixel ratio underneath us and a ratio
     captured once at boot pins post to whatever the first frame used. */
  /* Pixels again and not a ratio: a flat 1.5 is plenty on a monitor and
     half the sharpness of a phone, so it never cuts below 1.4 megapixels. */
  const fxRatio = () => {
    renderer.getSize(size);
    return Math.min(renderer.getPixelRatio(), Math.max(1.5, Math.sqrt(1.4e6 / Math.max(1, size.x * size.y))));
  };
  composer.setPixelRatio(fxRatio());
  composer.setSize(size.x, size.y);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // the kernel is the expensive half of SSAO and the blur hides most of the
  // difference, so it runs at half the default sample count
  const ssao = new SSAOPass(scene, camera, size.x, size.y, 16);
  ssao.kernelRadius = 0.5;
  ssao.minDistance = 0.0012;
  ssao.maxDistance = 0.08;
  ssao.enabled = false;
  composer.addPass(ssao);

  const outline = new OutlinePass(new THREE.Vector2(size.x, size.y), scene, camera);
  outline.edgeStrength = 3.4;
  outline.edgeGlow = 0.0;
  outline.edgeThickness = 1.4;
  outline.pulsePeriod = 0;
  outline.visibleEdgeColor.set('#10141c');
  outline.hiddenEdgeColor.set('#10141c');
  // OutlinePass composites additively, which is built for bright selection
  // glows and cannot lay down a dark ink line. The inverted hulls stay.
  outline.enabled = false;
  composer.addPass(outline);

    // there is no HDR here, so anything but a very high threshold blooms the
  // whole sky and milks the image
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.22, 0.35, 0.96);
  bloom.enabled = false;
  composer.addPass(bloom);

  /* Grading. The natural pipeline renders a flat, honest linear image; this
     is where it gets its contrast back — a soft toe in the shadows, a little
     saturation, and a cool/warm split so midday does not read as fog. */
  const GRADE = {
    uniforms: {
      tDiffuse: { value: null },
      uAmount: { value: 0 },
      uContrast: { value: 1.22 },
      uSat: { value: 1.14 },
      uLift: { value: new THREE.Color(0x070a10) },
      uGain: { value: new THREE.Color(0xfdf6ea) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float uAmount, uContrast, uSat;
      uniform vec3 uLift, uGain;
      varying vec2 vUv;
      void main() {
        vec4 src = texture2D(tDiffuse, vUv);
        vec3 c = src.rgb;
        // contrast about mid grey, then saturation, then a warm gain and a
        // cool lift in the shadows. Nothing here changes overall exposure.
        // a shoulder first: what is over bright rolls off instead of
        // running into the stop one channel at a time, which is what
        // turned a sunlit field to neon
        c = mix(c, 1.0 - exp(-(c - 0.6) / 0.4) * 0.4, step(0.6, c));
        vec3 g = (c - 0.45) * uContrast + 0.45;
        float l = dot(g, vec3(0.2126, 0.7152, 0.0722));
        g = mix(vec3(l), g, uSat);
        g = mix(uLift, uGain, clamp(g, 0.0, 1.0));
        gl_FragColor = vec4(mix(src.rgb, clamp(g, 0.0, 1.0), uAmount), src.a);
      }`,
  };
  const grade = new ShaderPass(GRADE);
  composer.addPass(grade);

  const smaa = new SMAAPass(size.x * fxRatio(), size.y * fxRatio());
  composer.addPass(smaa);

  /* OutputPass is tone mapping plus a colour-space conversion. This
     renderer does neither — NoToneMapping, linear output — so it is a
     whole-screen copy that changes not one pixel. That is cheap enough
     to ignore on a desktop and is not on a phone, where every
     fullscreen pass is another round trip through memory. */
  const output = new OutputPass();
  composer.addPass(output);

  const api = {
    composer, outline, bloom, ssao, smaa, grade, output,
    scene, camera,

    /** Swap in a different scene (the delve interiors run their own). */
    use(newScene, newCamera) {
      renderPass.scene = newScene;
      renderPass.camera = newCamera || camera;
      outline.renderScene = newScene;
      outline.renderCamera = newCamera || camera;
      ssao.scene = newScene;
      ssao.camera = newCamera || camera;
    },

    setOutlined(objects) { outline.selectedObjects = objects; },

    setQuality(opts) {
      if (opts.outline !== undefined) outline.enabled = false;
      if (opts.bloom !== undefined) bloom.enabled = opts.bloom;
      if (opts.ssao !== undefined) ssao.enabled = opts.ssao;
      if (opts.smaa !== undefined) smaa.enabled = opts.smaa;
      if (opts.edge !== undefined) outline.edgeStrength = opts.edge;
      if (opts.grade !== undefined) grade.uniforms.uAmount.value = opts.grade;
      if (opts.output !== undefined) {
        output.enabled = opts.output
          && (renderer.toneMapping !== THREE.NoToneMapping
            || renderer.outputColorSpace !== THREE.LinearSRGBColorSpace);
      }
    },

    resize(w, h) {
      const fx = fxRatio();
      composer.setSize(w, h);
      composer.setPixelRatio(fx);
      outline.setSize(w, h);
      bloom.setSize(w, h);
      ssao.setSize(w, h);
      if (smaa.setSize) smaa.setSize(w * fx, h * fx);
    },

    /** Something to compile the passes a tier runs with, before it runs them. */
    shapes(tier) {
      const mats = [];
      if (tier >= 2) mats.push(smaa.materialEdges, smaa.materialWeights, smaa.materialBlend);
      if (tier >= 3) mats.push(bloom.materialHighPassFilter, ...bloom.separableBlurMaterials, bloom.compositeMaterial, bloom.blendMaterial, bloom.basic);
      const shape = new THREE.PlaneGeometry(2, 2);
      return mats.map(m => {
        const o = new THREE.Mesh(shape, m);
        o.userData.alone = true;      // a pass is drawn in no scene, and the fog would show
        return o;
      });
    },

    render() {
      // the lens draws in when the camera is close to a wall
      const u = ssao.ssaoMaterial.uniforms;
      u.cameraNear.value = ssao.camera.near;
      u.cameraProjectionMatrix.value.copy(ssao.camera.projectionMatrix);
      u.cameraInverseProjectionMatrix.value.copy(ssao.camera.projectionMatrixInverse);
      composer.render();
    },
  };
  return api;
}

/** The inverted-hull shells are redundant once the edge pass runs. */
export function hideHulls(root, hidden) {
  root.traverse(o => {
    if (o.userData && o.userData.isShell) o.visible = !hidden;
  });
}
