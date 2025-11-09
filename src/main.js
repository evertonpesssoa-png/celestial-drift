import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import GUI from 'lil-gui';
import nebulaVertexShader from './shaders/nebula/vertex.glsl';
import nebulaFragmentShader from './shaders/nebula/fragment.glsl';
import './style.css';
import Stats from 'three/examples/jsm/libs/stats.module.js';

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

    this.shaderParams = {
      paletteA_r: 0.05,
      paletteA_g: 0.45,
      paletteA_b: 0.35,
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
      uBackgroundIntensity: 5.0,
      uAccentIntensity: 5.2,
      uVibrantMix: 1.0,
      uCentralFalloffPower: 0.75,
      uAccentFalloffPower: 1.5,
      uTimeScale: 1.5,
      rotationSpeed: 0.002,
      uEdgeSmoothMin: 0.4,
      uEdgeSmoothMax: 1.0,
    };

    this.initNebula();
    this.initCamera();
    this.initRenderer();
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
            this.shaderParams.paletteA_r,
            this.shaderParams.paletteA_g,
            this.shaderParams.paletteA_b
          ),
        },
        uPaletteB: {
          value: new THREE.Vector3(
            this.shaderParams.paletteB_r,
            this.shaderParams.paletteB_g,
            this.shaderParams.paletteB_b
          ),
        },
        uPaletteC: {
          value: new THREE.Vector3(
            this.shaderParams.paletteC_r,
            this.shaderParams.paletteC_g,
            this.shaderParams.paletteC_b
          ),
        },
        uPaletteD: {
          value: new THREE.Vector3(
            this.shaderParams.paletteD_r,
            this.shaderParams.paletteD_g,
            this.shaderParams.paletteD_b
          ),
        },

        uBaseColor: {
          value: new THREE.Vector3(
            this.shaderParams.darkBlue_r,
            this.shaderParams.darkBlue_g,
            this.shaderParams.darkBlue_b
          ),
        },

        uColorT_sceneNoise: { value: this.shaderParams.uColorT_sceneNoise },
        uColorT_lowFreqNoise: { value: this.shaderParams.uColorT_lowFreqNoise },

        uWarpAmount: { value: this.shaderParams.uWarpAmount },
        uRotationAmount: { value: this.shaderParams.uRotationAmount },

        uFbmOctaves: { value: Math.floor(this.shaderParams.uFbmOctaves) },
        uFbmScale: { value: this.shaderParams.uFbmScale },
        uFbmLacunarity: { value: this.shaderParams.uFbmLacunarity },

        uBackgroundIntensity: { value: this.shaderParams.uBackgroundIntensity },
        uAccentIntensity: { value: this.shaderParams.uAccentIntensity },
        uVibrantMix: { value: this.shaderParams.uVibrantMix },

        uCentralFalloffPower: { value: this.shaderParams.uCentralFalloffPower },
        uAccentFalloffPower: { value: this.shaderParams.uAccentFalloffPower },

        uTimeScale: { value: this.shaderParams.uTimeScale },

        uEdgeSmoothMin: { value: this.shaderParams.uEdgeSmoothMin },
        uEdgeSmoothMax: { value: this.shaderParams.uEdgeSmoothMax },
      },
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
    });

    this.nebulaMaterial = material;

    texLoader.load('/assets/textures/noise/noise.png', (tex) => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.minFilter = THREE.NearestFilter;
      tex.magFilter = THREE.NearestFilter;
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
      model.scale.set(22.0, 20.0, 22.0);
      model.position.set(0, 2.5, 0);
      model.rotation.set(3.142, 0, 0);

      model.traverse((child) => {
        if (child.isMesh) {
          child.material = this.nebulaMaterial;
        }
      });

      this.scene.add(model);
      this.nebulaMesh = model;
    });
  }

  initGUI() {
    const nebulaFolder = this.gui.addFolder('Nebula Settings');

    const paletteAFolder = nebulaFolder.addFolder('Palette A (Offset)');
    paletteAFolder
      .add(this.shaderParams, 'paletteA_r', 0, 1, 0.01)
      .name('Red')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteA.value.x = v;
      });
    paletteAFolder
      .add(this.shaderParams, 'paletteA_g', 0, 1, 0.01)
      .name('Green')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteA.value.y = v;
      });
    paletteAFolder
      .add(this.shaderParams, 'paletteA_b', 0, 1, 0.01)
      .name('Blue')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteA.value.z = v;
      });

    const paletteBFolder = nebulaFolder.addFolder('Palette B (Amplitude)');
    paletteBFolder
      .add(this.shaderParams, 'paletteB_r', 0, 1, 0.01)
      .name('Red')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteB.value.x = v;
      });
    paletteBFolder
      .add(this.shaderParams, 'paletteB_g', 0, 1, 0.01)
      .name('Green')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteB.value.y = v;
      });
    paletteBFolder
      .add(this.shaderParams, 'paletteB_b', 0, 1, 0.01)
      .name('Blue')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteB.value.z = v;
      });

    const paletteCFolder = nebulaFolder.addFolder('Palette C (Frequency)');
    paletteCFolder
      .add(this.shaderParams, 'paletteC_r', 0, 5, 0.1)
      .name('Red')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteC.value.x = v;
      });
    paletteCFolder
      .add(this.shaderParams, 'paletteC_g', 0, 5, 0.1)
      .name('Green')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteC.value.y = v;
      });
    paletteCFolder
      .add(this.shaderParams, 'paletteC_b', 0, 5, 0.1)
      .name('Blue')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteC.value.z = v;
      });

    const paletteDFolder = nebulaFolder.addFolder('Palette D (Phase)');
    paletteDFolder
      .add(this.shaderParams, 'paletteD_r', 0, 1, 0.01)
      .name('Red')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteD.value.x = v;
      });
    paletteDFolder
      .add(this.shaderParams, 'paletteD_g', 0, 1, 0.01)
      .name('Green')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteD.value.y = v;
      });
    paletteDFolder
      .add(this.shaderParams, 'paletteD_b', 0, 1, 0.01)
      .name('Blue')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uPaletteD.value.z = v;
      });

    const baseColorFolder = nebulaFolder.addFolder('Dark Blue Base');
    baseColorFolder
      .add(this.shaderParams, 'darkBlue_r', 0, 1, 0.01)
      .name('Red')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uBaseColor.value.x = v;
      });
    baseColorFolder
      .add(this.shaderParams, 'darkBlue_g', 0, 1, 0.01)
      .name('Green')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uBaseColor.value.y = v;
      });
    baseColorFolder
      .add(this.shaderParams, 'darkBlue_b', 0, 1, 0.01)
      .name('Blue')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uBaseColor.value.z = v;
      });

    const colorMixFolder = nebulaFolder.addFolder('Color Mixing');
    colorMixFolder
      .add(this.shaderParams, 'uColorT_sceneNoise', 0, 1, 0.01)
      .name('Scene Noise')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uColorT_sceneNoise.value = v;
      });
    colorMixFolder
      .add(this.shaderParams, 'uColorT_lowFreqNoise', 0, 1, 0.01)
      .name('Low Freq Noise')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uColorT_lowFreqNoise.value = v;
      });
    colorMixFolder
      .add(this.shaderParams, 'uVibrantMix', 0, 3, 0.1)
      .name('Vibrant Mix')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uVibrantMix.value = v;
      });

    const noiseFolder = nebulaFolder.addFolder('Noise & Warping');
    noiseFolder
      .add(this.shaderParams, 'uWarpAmount', 0, 2, 0.1)
      .name('Warp Amount')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uWarpAmount.value = v;
      });
    noiseFolder
      .add(this.shaderParams, 'uRotationAmount', 0, 1, 0.01)
      .name('Rotation Amount')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uRotationAmount.value = v;
      });
    noiseFolder
      .add(this.shaderParams, 'uFbmScale', 1, 10, 0.1)
      .name('FBM Scale')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uFbmScale.value = v;
      });
    noiseFolder
      .add(this.shaderParams, 'uFbmLacunarity', 1.5, 3, 0.1)
      .name('FBM Lacunarity')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uFbmLacunarity.value = v;
      });
    noiseFolder
      .add(this.shaderParams, 'uFbmOctaves', 1, 8, 1)
      .name('FBM Octaves')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uFbmOctaves.value = Math.floor(v);
      });

    const intensityFolder = nebulaFolder.addFolder('Intensity');
    intensityFolder
      .add(this.shaderParams, 'uBackgroundIntensity', 0, 10, 0.1)
      .name('Background')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uBackgroundIntensity.value = v;
      });
    intensityFolder
      .add(this.shaderParams, 'uAccentIntensity', 0, 5, 0.1)
      .name('Accent')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uAccentIntensity.value = v;
      });

    const falloffFolder = nebulaFolder.addFolder('Falloff');
    falloffFolder
      .add(this.shaderParams, 'uCentralFalloffPower', 0.1, 2, 0.05)
      .name('Central Power')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uCentralFalloffPower.value = v;
      });
    falloffFolder
      .add(this.shaderParams, 'uAccentFalloffPower', 0.1, 3, 0.1)
      .name('Accent Power')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uAccentFalloffPower.value = v;
      });

    const edgeFolder = nebulaFolder.addFolder('Edge');
    edgeFolder
      .add(this.shaderParams, 'uEdgeSmoothMin', 0, 1, 0.05)
      .name('Smooth Min')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uEdgeSmoothMin.value = v;
      });
    edgeFolder
      .add(this.shaderParams, 'uEdgeSmoothMax', 0, 2, 0.05)
      .name('Smooth Max')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uEdgeSmoothMax.value = v;
      });

    const animationFolder = nebulaFolder.addFolder('Animation');
    animationFolder
      .add(this.shaderParams, 'uTimeScale', 0, 5, 0.1)
      .name('Time Scale')
      .onChange((v) => {
        this.nebulaMaterial.uniforms.uTimeScale.value = v;
      });
    animationFolder
      .add(this.shaderParams, 'rotationSpeed', 0, 0.02, 0.001)
      .name('Rotation Speed');

    nebulaFolder.close();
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
    this.camera.position.set(-8.0, 15.0, 25.0);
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

  initControls() {
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.dampingFactor = 0.05;
    this.controls.minDistance = 5;
    this.controls.maxDistance = 30;
    this.controls.target.set(0, 2.5, 0);
    this.controls.update();
  }

  initEventListeners() {
    window.addEventListener('resize', () => this.handleResize());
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

    if (this.nebulaMesh) {
      const localY = new THREE.Vector3(0, -1.0, 0);
      localY.applyQuaternion(this.nebulaMesh.quaternion);
      this.nebulaMesh.rotateOnWorldAxis(
        localY,
        this.shaderParams.rotationSpeed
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
