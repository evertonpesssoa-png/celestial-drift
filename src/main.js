import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import GUI from 'lil-gui';
import Stats from 'three/examples/jsm/libs/stats.module.js';
import nebulaVertexShader from './shaders/nebula/vertex.glsl';
import nebulaFragmentShader from './shaders/nebula/fragment.glsl';
import starsVertexShader from './shaders/stars/vertex.glsl';
import starsFragmentShader from './shaders/stars/fragment.glsl';
import ambientStarsVertexShader from './shaders/ambientStars/vertex.glsl';
import ambientStarsFragmentShader from './shaders/ambientStars/fragment.glsl';
import { lerp } from './utils/helpers';

class SpaceRenderer {
  constructor() {
    this.gui = new GUI();
    this.canvas = document.querySelector('canvas.webgl');
    this.scene = new THREE.Scene();
    this.sizes = {
      width: window.innerWidth,
      height: window.innerHeight,
    };
    this.clock = new THREE.Clock();

    this.nebulaShaderParams = {
      paletteA_r: 0.14,
      paletteA_g: 0.45,
      paletteA_b: 0.42,
      paletteB_r: 1.0,
      paletteB_g: 0.3,
      paletteB_b: 0.13,
      paletteC_r: 1.2,
      paletteC_g: 1.1,
      paletteC_b: 2.1,
      paletteD_r: 0.0,
      paletteD_g: 0.1,
      paletteD_b: 0.2,
      darkBlue_r: 0.35,
      darkBlue_g: 0.24,
      darkBlue_b: 0.21,
      uColorT_sceneNoise: 0.7,
      uColorT_lowFreqNoise: 0.2,
      uWarpAmount: 0.6,
      uRotationAmount: 0.25,
      uFbmOctaves: 6,
      uFbmScale: 2.8,
      uFbmLacunarity: 2.5,
      uBackgroundIntensity: 4.5,
      uAccentIntensity: 4.5,
      uVibrantMix: 1.0,
      uCentralFalloffPower: 0.4,
      uAccentFalloffPower: 1.5,
      uTimeScale: 1.2,
      rotationSpeed: 0.001,
      uEdgeSmoothMin: 0.4,
      uEdgeSmoothMax: 1.0,
    };

    this.nebulaTransformParams = {
      scaleX: 22.0,
      scaleY: 22.0,
      scaleZ: 22.0,
      positionX: 0,
      positionY: 5.5,
      positionZ: 0,
      rotationX: 3.03,
      rotationY: 0.0,
      rotationZ: 5.668,
    };

    this.mouseSmoothingParams = {
      lerpFactor: 0.1,
    };

    this.initNebula();
    this.initStars();
    this.initAmbientStars();
    this.initCamera();
    this.initRenderer();
    this.initRayCaster();
    this.initControls();
    this.initGUI();
    this.initEventListeners();
    this.initStatsMonitor();
    this.startAnimationLoop();
  }

  initNebula() {
    const gltfLoader = new GLTFLoader();
    const texLoader = new THREE.TextureLoader();

    const placeholder = new THREE.DataTexture(
      new Uint8Array([128, 128, 128, 255]),
      1,
      1,
      THREE.RGBAFormat
    );
    placeholder.needsUpdate = true;

    const material = new THREE.ShaderMaterial({
      vertexShader: nebulaVertexShader,
      fragmentShader: nebulaFragmentShader,
      uniforms: {
        uTime: { value: 0.0 },
        uResolution: {
          value: new THREE.Vector2(this.sizes.width, this.sizes.height),
        },
        uNoiseTexture: { value: placeholder },
        uNoiseTextureSize: { value: new THREE.Vector2(1, 1) },

        uPaletteA: {
          value: new THREE.Vector3(
            this.nebulaShaderParams.paletteA_r,
            this.nebulaShaderParams.paletteA_g,
            this.nebulaShaderParams.paletteA_b
          ),
        },
        uPaletteB: {
          value: new THREE.Vector3(
            this.nebulaShaderParams.paletteB_r,
            this.nebulaShaderParams.paletteB_g,
            this.nebulaShaderParams.paletteB_b
          ),
        },
        uPaletteC: {
          value: new THREE.Vector3(
            this.nebulaShaderParams.paletteC_r,
            this.nebulaShaderParams.paletteC_g,
            this.nebulaShaderParams.paletteC_b
          ),
        },
        uPaletteD: {
          value: new THREE.Vector3(
            this.nebulaShaderParams.paletteD_r,
            this.nebulaShaderParams.paletteD_g,
            this.nebulaShaderParams.paletteD_b
          ),
        },

        uBaseColor: {
          value: new THREE.Vector3(
            this.nebulaShaderParams.darkBlue_r,
            this.nebulaShaderParams.darkBlue_g,
            this.nebulaShaderParams.darkBlue_b
          ),
        },

        uColorT_sceneNoise: {
          value: this.nebulaShaderParams.uColorT_sceneNoise,
        },
        uColorT_lowFreqNoise: {
          value: this.nebulaShaderParams.uColorT_lowFreqNoise,
        },

        uWarpAmount: { value: this.nebulaShaderParams.uWarpAmount },
        uRotationAmount: { value: this.nebulaShaderParams.uRotationAmount },

        uFbmOctaves: { value: Math.floor(this.nebulaShaderParams.uFbmOctaves) },
        uFbmScale: { value: this.nebulaShaderParams.uFbmScale },
        uFbmLacunarity: { value: this.nebulaShaderParams.uFbmLacunarity },

        uBackgroundIntensity: {
          value: this.nebulaShaderParams.uBackgroundIntensity,
        },
        uAccentIntensity: { value: this.nebulaShaderParams.uAccentIntensity },
        uVibrantMix: { value: this.nebulaShaderParams.uVibrantMix },

        uCentralFalloffPower: {
          value: this.nebulaShaderParams.uCentralFalloffPower,
        },
        uAccentFalloffPower: {
          value: this.nebulaShaderParams.uAccentFalloffPower,
        },

        uTimeScale: { value: this.nebulaShaderParams.uTimeScale },

        uEdgeSmoothMin: { value: this.nebulaShaderParams.uEdgeSmoothMin },
        uEdgeSmoothMax: { value: this.nebulaShaderParams.uEdgeSmoothMax },
      },
      transparent: true,
      depthWrite: false,
    });

    this.nebulaMaterial = material;

    texLoader.load('/assets/textures/noise/noise.png', (tex) => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      tex.encoding = THREE.LinearEncoding;
      tex.needsUpdate = true;
      this.nebulaMaterial.uniforms.uNoiseTexture.value = tex;
      if (tex.image && tex.image.width && tex.image.height) {
        this.nebulaMaterial.uniforms.uNoiseTextureSize.value.set(
          tex.image.width,
          tex.image.height
        );
      } else {
        this.nebulaMaterial.uniforms.uNoiseTextureSize.value.set(160, 83);
      }
    });

    gltfLoader.load('/assets/models/nebula_model.glb', (gltf) => {
      const model = gltf.scene;
      model.scale.set(
        this.nebulaTransformParams.scaleX,
        this.nebulaTransformParams.scaleY,
        this.nebulaTransformParams.scaleZ
      );
      model.position.set(
        this.nebulaTransformParams.positionX,
        this.nebulaTransformParams.positionY,
        this.nebulaTransformParams.positionZ
      );
      model.rotation.set(
        this.nebulaTransformParams.rotationX,
        this.nebulaTransformParams.rotationY,
        this.nebulaTransformParams.rotationZ
      );

      model.traverse((child) => {
        if (child.isMesh) {
          child.material = this.nebulaMaterial;
        }
      });

      this.scene.add(model);
      this.nebulaMesh = model;
      model.renderOrder = 0;
    });
  }

  initStars() {
    this.starsMaterial = new THREE.ShaderMaterial({
      vertexShader: starsVertexShader,
      fragmentShader: starsFragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uResolution: {
          value: new THREE.Vector2(this.sizes.width, this.sizes.height),
        },
        uTexture: {
          value: new THREE.TextureLoader().load(
            '/assets/textures/particles/particle.jpg'
          ),
        },
        uMouse: {
          value: new THREE.Vector3(),
        },
      },
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    let starsCount = 10000;
    let minRadius = 6;
    let maxRadius = 17;

    this.starsGeometry = new THREE.PlaneGeometry(1, 1);
    this.starsInstanceGeo = new THREE.InstancedBufferGeometry();
    this.starsInstanceGeo.instanceCount = starsCount;
    this.starsInstanceGeo.setAttribute(
      'position',
      this.starsGeometry.getAttribute('position')
    );
    this.starsInstanceGeo.index = this.starsGeometry.index;

    let pos = new Float32Array(starsCount * 3);

    for (let i = 0; i < starsCount; i++) {
      let angle = Math.random() * 2 * Math.PI;
      let r = lerp(minRadius, maxRadius, Math.random());

      let x = r * Math.sin(angle);
      let z = r * Math.cos(angle);

      let distFromCenter = Math.sqrt(x * x + z * z);
      let normalizedDist =
        (distFromCenter - minRadius) / (maxRadius - minRadius);

      let curveDepth = 3.0;
      let curvePower = 8.0;
      let y =
        -Math.pow(normalizedDist, curvePower) * curveDepth +
        Math.random() * 1.5;

      pos.set([x, y, z], i * 3);
    }

    this.starsInstanceGeo.setAttribute(
      'pos',
      new THREE.InstancedBufferAttribute(pos, 3, false)
    );
    this.stars = new THREE.Mesh(this.starsInstanceGeo, this.starsMaterial);
    this.stars.position.y = 4.5;
    this.stars.renderOrder = 1;

    this.stars.rotation.set(
      this.nebulaTransformParams.rotationX,
      this.nebulaTransformParams.rotationY,
      this.nebulaTransformParams.rotationZ
    );
    this.scene.add(this.stars);
  }

  initAmbientStars() {
    this.ambientStarsMaterial = new THREE.ShaderMaterial({
      vertexShader: ambientStarsVertexShader,
      fragmentShader: ambientStarsFragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uResolution: {
          value: new THREE.Vector2(this.sizes.width, this.sizes.height),
        },
        uTexture: {
          value: new THREE.TextureLoader().load(
            '/assets/textures/particles/particle.jpg'
          ),
        },
      },
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    let ambientStarsCount = 2500;
    let minRadius = 20;
    let maxRadius = 100;

    this.ambientStarsGeometry = new THREE.PlaneGeometry(1, 1);
    this.ambientStarsInstanceGeo = new THREE.InstancedBufferGeometry();
    this.ambientStarsInstanceGeo.instanceCount = ambientStarsCount;
    this.ambientStarsInstanceGeo.setAttribute(
      'position',
      this.ambientStarsGeometry.getAttribute('position')
    );
    this.ambientStarsInstanceGeo.index = this.ambientStarsGeometry.index;

    let pos = new Float32Array(ambientStarsCount * 3);

    for (let i = 0; i < ambientStarsCount; i++) {
      let theta = Math.random() * Math.PI * 2;
      let phi = Math.acos(2 * Math.random() - 1);
      let r = lerp(minRadius, maxRadius, Math.random());

      let x = r * Math.sin(phi) * Math.cos(theta);
      let y = r * Math.sin(phi) * Math.sin(theta);
      let z = r * Math.cos(phi);

      pos.set([x, y, z], i * 3);
    }

    this.ambientStarsInstanceGeo.setAttribute(
      'pos',
      new THREE.InstancedBufferAttribute(pos, 3, false)
    );

    this.ambientStars = new THREE.Mesh(
      this.ambientStarsInstanceGeo,
      this.ambientStarsMaterial
    );
    this.ambientStars.renderOrder = -1;
    this.scene.add(this.ambientStars);
  }

  initGUI() {
    const nebulaFolder = this.gui.addFolder('Nebula Settings');

    const transformFolder = nebulaFolder.addFolder('Transform');

    const scaleFolder = transformFolder.addFolder('Scale');
    scaleFolder
      .add(this.nebulaTransformParams, 'scaleX', 1, 50, 0.5)
      .name('Scale X')
      .onChange((v) => {
        if (this.nebulaMesh) this.nebulaMesh.scale.x = v;
      });
    scaleFolder
      .add(this.nebulaTransformParams, 'scaleY', 1, 50, 0.5)
      .name('Scale Y')
      .onChange((v) => {
        if (this.nebulaMesh) this.nebulaMesh.scale.y = v;
      });
    scaleFolder
      .add(this.nebulaTransformParams, 'scaleZ', 1, 50, 0.5)
      .name('Scale Z')
      .onChange((v) => {
        if (this.nebulaMesh) this.nebulaMesh.scale.z = v;
      });

    const positionFolder = transformFolder.addFolder('Position');
    positionFolder
      .add(this.nebulaTransformParams, 'positionX', -20, 20, 0.1)
      .name('Position X')
      .onChange((v) => {
        if (this.nebulaMesh) this.nebulaMesh.position.x = v;
      });
    positionFolder
      .add(this.nebulaTransformParams, 'positionY', -20, 20, 0.1)
      .name('Position Y')
      .onChange((v) => {
        if (this.nebulaMesh) this.nebulaMesh.position.y = v;
      });
    positionFolder
      .add(this.nebulaTransformParams, 'positionZ', -20, 20, 0.1)
      .name('Position Z')
      .onChange((v) => {
        if (this.nebulaMesh) this.nebulaMesh.position.z = v;
      });

    const rotationFolder = transformFolder.addFolder('Rotation');
    rotationFolder
      .add(this.nebulaTransformParams, 'rotationX', 0, Math.PI * 2, 0.001)
      .name('Rotation X')
      .onChange((v) => {
        if (this.nebulaMesh) this.nebulaMesh.rotation.x = v;
      });
    rotationFolder
      .add(this.nebulaTransformParams, 'rotationY', 0, Math.PI * 2, 0.001)
      .name('Rotation Y')
      .onChange((v) => {
        if (this.nebulaMesh) this.nebulaMesh.rotation.y = v;
      });
    rotationFolder
      .add(this.nebulaTransformParams, 'rotationZ', 0, Math.PI * 2, 0.001)
      .name('Rotation Z')
      .onChange((v) => {
        if (this.nebulaMesh) this.nebulaMesh.rotation.z = v;
      });

    const paletteAFolder = nebulaFolder.addFolder('Palette A (Offset)');
    paletteAFolder
      .add(this.nebulaShaderParams, 'paletteA_r', 0, 1, 0.01)
      .name('Red')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteA.value.x = v;
      });
    paletteAFolder
      .add(this.nebulaShaderParams, 'paletteA_g', 0, 1, 0.01)
      .name('Green')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteA.value.y = v;
      });
    paletteAFolder
      .add(this.nebulaShaderParams, 'paletteA_b', 0, 1, 0.01)
      .name('Blue')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteA.value.z = v;
      });

    const paletteBFolder = nebulaFolder.addFolder('Palette B (Amplitude)');
    paletteBFolder
      .add(this.nebulaShaderParams, 'paletteB_r', 0, 1, 0.01)
      .name('Red')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteB.value.x = v;
      });
    paletteBFolder
      .add(this.nebulaShaderParams, 'paletteB_g', 0, 1, 0.01)
      .name('Green')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteB.value.y = v;
      });
    paletteBFolder
      .add(this.nebulaShaderParams, 'paletteB_b', 0, 1, 0.01)
      .name('Blue')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteB.value.z = v;
      });

    const paletteCFolder = nebulaFolder.addFolder('Palette C (Frequency)');
    paletteCFolder
      .add(this.nebulaShaderParams, 'paletteC_r', 0, 5, 0.1)
      .name('Red')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteC.value.x = v;
      });
    paletteCFolder
      .add(this.nebulaShaderParams, 'paletteC_g', 0, 5, 0.1)
      .name('Green')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteC.value.y = v;
      });
    paletteCFolder
      .add(this.nebulaShaderParams, 'paletteC_b', 0, 5, 0.1)
      .name('Blue')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteC.value.z = v;
      });

    const paletteDFolder = nebulaFolder.addFolder('Palette D (Phase)');
    paletteDFolder
      .add(this.nebulaShaderParams, 'paletteD_r', 0, 1, 0.01)
      .name('Red')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteD.value.x = v;
      });
    paletteDFolder
      .add(this.nebulaShaderParams, 'paletteD_g', 0, 1, 0.01)
      .name('Green')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteD.value.y = v;
      });
    paletteDFolder
      .add(this.nebulaShaderParams, 'paletteD_b', 0, 1, 0.01)
      .name('Blue')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteD.value.z = v;
      });

    const baseColorFolder = nebulaFolder.addFolder('Dark Blue Base');
    baseColorFolder
      .add(this.nebulaShaderParams, 'darkBlue_r', 0, 1, 0.01)
      .name('Red')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uBaseColor.value.x = v;
      });
    baseColorFolder
      .add(this.nebulaShaderParams, 'darkBlue_g', 0, 1, 0.01)
      .name('Green')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uBaseColor.value.y = v;
      });
    baseColorFolder
      .add(this.nebulaShaderParams, 'darkBlue_b', 0, 1, 0.01)
      .name('Blue')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uBaseColor.value.z = v;
      });

    const colorMixFolder = nebulaFolder.addFolder('Color Mixing');
    colorMixFolder
      .add(this.nebulaShaderParams, 'uColorT_sceneNoise', 0, 1, 0.01)
      .name('Scene Noise')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uColorT_sceneNoise.value = v;
      });
    colorMixFolder
      .add(this.nebulaShaderParams, 'uColorT_lowFreqNoise', 0, 1, 0.01)
      .name('Low Freq Noise')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uColorT_lowFreqNoise.value = v;
      });
    colorMixFolder
      .add(this.nebulaShaderParams, 'uVibrantMix', 0, 3, 0.1)
      .name('Vibrant Mix')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uVibrantMix.value = v;
      });

    const noiseFolder = nebulaFolder.addFolder('Noise & Warping');
    noiseFolder
      .add(this.nebulaShaderParams, 'uWarpAmount', 0, 2, 0.1)
      .name('Warp Amount')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uWarpAmount.value = v;
      });
    noiseFolder
      .add(this.nebulaShaderParams, 'uRotationAmount', 0, 1, 0.01)
      .name('Rotation Amount')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uRotationAmount.value = v;
      });
    noiseFolder
      .add(this.nebulaShaderParams, 'uFbmScale', 1, 10, 0.1)
      .name('FBM Scale')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uFbmScale.value = v;
      });
    noiseFolder
      .add(this.nebulaShaderParams, 'uFbmLacunarity', 1.5, 3, 0.1)
      .name('FBM Lacunarity')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uFbmLacunarity.value = v;
      });
    noiseFolder
      .add(this.nebulaShaderParams, 'uFbmOctaves', 1, 8, 1)
      .name('FBM Octaves')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uFbmOctaves.value = Math.floor(v);
      });

    const intensityFolder = nebulaFolder.addFolder('Intensity');
    intensityFolder
      .add(this.nebulaShaderParams, 'uBackgroundIntensity', 0, 10, 0.1)
      .name('Background')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uBackgroundIntensity.value = v;
      });
    intensityFolder
      .add(this.nebulaShaderParams, 'uAccentIntensity', 0, 5, 0.1)
      .name('Accent')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uAccentIntensity.value = v;
      });

    const falloffFolder = nebulaFolder.addFolder('Falloff');
    falloffFolder
      .add(this.nebulaShaderParams, 'uCentralFalloffPower', 0.1, 2, 0.05)
      .name('Central Power')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uCentralFalloffPower.value = v;
      });
    falloffFolder
      .add(this.nebulaShaderParams, 'uAccentFalloffPower', 0.1, 3, 0.1)
      .name('Accent Power')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uAccentFalloffPower.value = v;
      });

    const edgeFolder = nebulaFolder.addFolder('Edge');
    edgeFolder
      .add(this.nebulaShaderParams, 'uEdgeSmoothMin', 0, 1, 0.05)
      .name('Smooth Min')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uEdgeSmoothMin.value = v;
      });
    edgeFolder
      .add(this.nebulaShaderParams, 'uEdgeSmoothMax', 0, 2, 0.05)
      .name('Smooth Max')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uEdgeSmoothMax.value = v;
      });

    const animationFolder = nebulaFolder.addFolder('Animation');
    animationFolder
      .add(this.nebulaShaderParams, 'uTimeScale', 0, 5, 0.1)
      .name('Time Scale')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uTimeScale.value = v;
      });
    animationFolder
      .add(this.nebulaShaderParams, 'rotationSpeed', 0, 0.02, 0.001)
      .name('Rotation Speed');

    const mouseFolder = this.gui.addFolder('Mouse Interaction');
    mouseFolder
      .add(this.mouseSmoothingParams, 'lerpFactor', 0.01, 0.3, 0.01)
      .name('Mouse Smoothing')
      .onChange((v) => {
        this.mouseSmoothingParams.lerpFactor = v;
      });
    mouseFolder.close();

    nebulaFolder.close();
    transformFolder.close();
    scaleFolder.close();
    positionFolder.close();
    rotationFolder.close();
    paletteAFolder.close();
    paletteBFolder.close();
    paletteCFolder.close();
    paletteDFolder.close();
    baseColorFolder.close();
    colorMixFolder.close();
    noiseFolder.close();
    intensityFolder.close();
    falloffFolder.close();
    edgeFolder.close();
    animationFolder.close();
  }

  initCamera() {
    this.camera = new THREE.PerspectiveCamera(
      45,
      this.sizes.width / this.sizes.height,
      0.1,
      1000
    );
    this.camera.position.set(-24.9, 1.6, 8.5);
    this.camera.lookAt(0, 2.5, 0);
    this.scene.add(this.camera);
  }

  initRenderer() {
    const gl = this.canvas.getContext('webgl2');
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      context: gl,
    });
    this.renderer.setSize(this.sizes.width, this.sizes.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.scene.background = new THREE.Color(0x000000);
  }

  initRayCaster() {
    this.rayCaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.targetPoint = new THREE.Vector3();
    this.smoothPoint = new THREE.Vector3();
  }

  initControls() {
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.dampingFactor = 0.05;
    this.controls.minDistance = 5;
    this.controls.maxDistance = 300;
    this.controls.target.set(0, 2.5, 0);
    this.controls.update();
  }

  initEventListeners() {
    window.addEventListener('resize', () => this.handleResize());
    this.rayCasterEvent();
  }

  rayCasterEvent() {
    let mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(100, 100, 10, 10).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({
        wireframe: true,
        visible: false,
      })
    );

    mesh.position.y = this.stars.position.y;
    mesh.rotation.set(
      this.nebulaTransformParams.rotationX,
      this.nebulaTransformParams.rotationY,
      this.nebulaTransformParams.rotationZ
    );

    this.scene.add(mesh);

    window.addEventListener('pointermove', (e) => {
      this.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;

      this.rayCaster.setFromCamera(this.pointer, this.camera);

      const intersects = this.rayCaster.intersectObjects([mesh]);

      if (intersects.length > 0) {
        this.targetPoint.copy(intersects[0].point);
      }
    });
  }

  initStatsMonitor() {
    this.statsNative = new Stats();
    document.body.append(this.statsNative.dom);
  }

  handleResize() {
    this.sizes.width = window.innerWidth;
    this.sizes.height = window.innerHeight;
    this.camera.aspect = this.sizes.width / this.sizes.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.sizes.width, this.sizes.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.nebulaMaterial.uniforms.uResolution.value.set(
      this.sizes.width,
      this.sizes.height
    );
  }

  animate() {
    const elapsedTime = this.clock.getElapsedTime();
    this.nebulaMaterial.uniforms.uTime.value = elapsedTime;

    this.starsMaterial.uniforms.uTime.value = elapsedTime;

    this.smoothPoint.lerp(
      this.targetPoint,
      this.mouseSmoothingParams.lerpFactor
    );
    this.starsMaterial.uniforms.uMouse.value = this.smoothPoint;

    this.ambientStarsMaterial.uniforms.uTime.value = elapsedTime;

    if (this.nebulaMesh) {
      const localY = new THREE.Vector3(0, -1.0, 0);
      localY.applyQuaternion(this.nebulaMesh.quaternion);
      this.nebulaMesh.rotateOnWorldAxis(
        localY,
        this.nebulaShaderParams.rotationSpeed
      );
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.statsNative.update();
    window.requestAnimationFrame(() => this.animate());
  }

  startAnimationLoop() {
    this.animate();
  }
}

new SpaceRenderer();
