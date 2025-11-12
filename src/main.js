import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import GUI from 'lil-gui';
import Stats from 'three/examples/jsm/libs/stats.module.js';
import { lerp } from './utils/helpers';
import nebulaVertexShader from './shaders/nebula/vertex.glsl';
import nebulaFragmentShader from './shaders/nebula/fragment.glsl';
import starsVertexShader from './shaders/stars/vertex.glsl';
import starsFragmentShader from './shaders/stars/fragment.glsl';
import ambientStarsVertexShader from './shaders/ambientStars/vertex.glsl';
import ambientStarsFragmentShader from './shaders/ambientStars/fragment.glsl';
import spaceVertexShader from './shaders/spaceFog/vertex.glsl';
import spaceFragmentShader from './shaders/spaceFog/fragment.glsl';
import asteroidsVertexShader from './shaders/asteroids/vertex.glsl';
import asteroidsFragmentShader from './shaders/asteroids/fragment.glsl';
import planetVertexShader from './shaders/planets/vertex.glsl';
import planetFragmentShader from './shaders/planets/fragment.glsl';
import jupiterFragmentShader from './shaders/planets/jupiterFragment.glsl';
import marsFragmentShader from './shaders/planets/marsFragment.glsl';
import neptuneFragmentShader from './shaders/planets/neptuneFragment.glsl';
import saturnRingVertexShader from './shaders/planets/saturnRingVertex.glsl';
import saturnRingFragmentShader from './shaders/planets/saturnRingFragment.glsl';

class SpaceRenderer {
  constructor() {
    const urlParams = new URLSearchParams(window.location.search);
    this.debugMode = urlParams.get('mode') === 'debug';

    this.gui = this.debugMode ? new GUI() : null;
    this.canvas = document.querySelector('canvas.webgl');
    this.scene = new THREE.Scene();
    this.sizes = {
      width: window.innerWidth,
      height: window.innerHeight,
    };
    this.clock = new THREE.Clock();

    this.loadingManager = new THREE.LoadingManager();
    this.loaderDiv = document.getElementById('loader');
    this.loaderButton = document.getElementById('loader-button');
    this.loaderText = document.getElementById('loader-text');
    this.loaderProgress = document.querySelector('.loader-progress');
    this.isLoaded = false;

    this.loadingManager.onStart = (url, itemsLoaded, itemsTotal) => {
      console.log(`Started loading: ${url}`);
      if (this.loaderProgress) {
        this.loaderProgress.textContent = '0%';
      }
    };

    this.loadingManager.onProgress = (url, itemsLoaded, itemsTotal) => {
      const progress = (itemsLoaded / itemsTotal) * 100;
      console.log(
        `Loading: ${itemsLoaded}/${itemsTotal} - ${Math.round(progress)}%`
      );
      
      if (this.loaderProgress) {
        this.loaderProgress.textContent = `${Math.round(progress)}%`;
      }
    };

    this.loadingManager.onLoad = () => {
      console.log('All assets loaded!');
      this.isLoaded = true;
      this.loaderText.textContent = 'BEGIN';
      this.loaderButton.classList.remove('loading');
      
      if (this.loaderProgress) {
        this.loaderProgress.textContent = '100%';
      }

      this.loaderButton.addEventListener('click', () => {
        if (this.isLoaded) {
          this.loaderButton.style.cursor = 'pointer';
          this.loaderDiv.classList.add('hidden');
          this.startAnimationLoop();
        }
      });
    };

    this.loadingManager.onError = (url) => {
      console.error(`Error loading: ${url}`);
    };

    this.loaderButton.classList.add('loading');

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

    this.parallaxParams = {
      enabled: true,
      strength: 2.25,
      smoothing: 0.05,
    };

    this.mouse = {
      x: 0,
      y: 0,
    };

    this.targetCameraOffset = {
      x: 0,
      y: 0,
    };

    this.currentCameraOffset = {
      x: 0,
      y: 0,
    };

    this.initialCameraPosition = null;
    this.adjustedCameraPosition = null;

    this.resizeTimeout = null;
    this.idealRatio = 16 / 9;
    this.ratioOverflow = 0;

    this.spaceSphereParams = {
      stop0Color: '#02272c',
      stop0Pos: 0.0,
      stop1Color: '#021022',
      stop1Pos: 0.35,
      stop2Color: '#001d33',
      stop2Pos: 0.65,
      stop3Color: '#011618',
      stop3Pos: 0.71,
      uScale: 1.5,
      uDensity: 1.11,
      uOpacity: 0.9,
      uNoiseScale: 2.87,
      uNoiseStrength: 1.05,
      uEdgeSoftness: 0.5,
      uGlowIntensity: 0.5,
    };

    this.asteroidParams = {
      count: 50,
      minRadius: 5,
      maxRadius: 20,
      orbitSpeed: 0.06,
      rotationSpeed: 1.1,
      verticalSpread: 15.0,
      asteroidSizeFactor: 0.085,
    };

    this.asteroidUniformDefaults = {
      uAmbient: 1.0,
      uDiffuseStrength: 1.1,
      uEnvMapIntensity: 2.5,
      uEnvLightStrength: 0.15,
      uRoughness: 0.95,
      uReflectionStrength: 0.02,
      uRimStrength: 0.2,
      uRimPower: 4.0,
      uVariationScale: 10.0,
      uVariationStrength: 0.1,
      uLightPosition: new THREE.Vector3(-20, 7.5, 27),
      uEnvMapIntensity: 1.8,
      uEnvLightStrength: 0.1,
    };

    this.asteroidColors = {
      type1: '#878787',
      type2: '#6e6e6e',
    };

    this.asteroidModel1 = null;
    this.asteroidModel2 = null;
    this.asteroidMesh1 = null;
    this.asteroidMesh2 = null;
    this.asteroidMaterial1 = null;
    this.asteroidMaterial2 = null;

    this.planets = [];
    this.planetGroup = null;
    this.planetParams = {
      lightPosition: new THREE.Vector3(-2, 8, 8),
      orbitRadius: 12,
      startAngle: -2.9415,
      verticalOffset: 6.0,
      orbitTilt: 0.0,
    };

    this.initNebula();
    this.initStars();
    this.initAmbientStars();
    this.initSpaceSphere();
    this.initAsteroids();
    this.initPlanets();

    this.initLights();
    this.initCubeMap();

    this.initCamera();
    this.initRenderer();
    this.initRayCaster();
    this.initControls();
    if (this.debugMode) {
      this.initGUI();
      this.initStatsMonitor();
    }
    this.initEventListeners();
  }

  initNebula() {
    const gltfLoader = new GLTFLoader(this.loadingManager);
    const texLoader = new THREE.TextureLoader(this.loadingManager);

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
      tex.colorSpace = THREE.LinearSRGBColorSpace;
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
          value: new THREE.TextureLoader(this.loadingManager).load(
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

      let curveDepth = 2.7;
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
          value: new THREE.TextureLoader(this.loadingManager).load(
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
    let minRadius = 2;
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

  initAsteroids() {
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');
    const gltfLoader = new GLTFLoader(this.loadingManager);
    gltfLoader.setDRACOLoader(dracoLoader);

    gltfLoader.load('/assets/models/asteroid_01.glb', (gltf) => {
      let mesh = null;
      gltf.scene.traverse((child) => {
        if (child.isMesh && !mesh) {
          mesh = child.clone();
        }
      });
      if (mesh) this.asteroidModel1 = mesh;
      this.tryCreateAsteroidInstances();
    });

    gltfLoader.load('/assets/models/asteroid_02.glb', (gltf) => {
      let mesh = null;
      gltf.scene.traverse((child) => {
        if (child.isMesh && !mesh) {
          mesh = child.clone();
        }
      });
      if (mesh) this.asteroidModel2 = mesh;
      this.tryCreateAsteroidInstances();
    });
  }

  tryCreateAsteroidInstances() {
    if (!this.asteroidModel1 || !this.asteroidModel2) return;
    this.createAsteroidInstances();
  }

  createAsteroidMaterial(baseColor) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: asteroidsVertexShader,
      fragmentShader: asteroidsFragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uOrbitSpeed: { value: this.asteroidParams.orbitSpeed },
        uRotationSpeed: { value: this.asteroidParams.rotationSpeed },
        uLightPosition: {
          value: this.asteroidUniformDefaults.uLightPosition.clone(),
        },
        uBaseColor: { value: new THREE.Color(baseColor) },
        uRoughness: { value: this.asteroidUniformDefaults.uRoughness },
        uEnvironmentMap: { value: this.environmentMap || null },
        uEnvMapIntensity: {
          value: this.asteroidUniformDefaults.uEnvMapIntensity,
        },
        uAmbient: { value: this.asteroidUniformDefaults.uAmbient },
        uDiffuseStrength: {
          value: this.asteroidUniformDefaults.uDiffuseStrength,
        },
        uEnvLightStrength: {
          value: this.asteroidUniformDefaults.uEnvLightStrength,
        },
        uReflectionStrength: {
          value: this.asteroidUniformDefaults.uReflectionStrength,
        },
        uRimStrength: { value: this.asteroidUniformDefaults.uRimStrength },
        uRimPower: { value: this.asteroidUniformDefaults.uRimPower },
        uVariationScale: {
          value: this.asteroidUniformDefaults.uVariationScale,
        },
        uVariationStrength: {
          value: this.asteroidUniformDefaults.uVariationStrength,
        },
      },
    });
    return mat;
  }

  disposeAsteroidMeshes() {
    if (this.asteroidMesh1) {
      this.scene.remove(this.asteroidMesh1);
      this.asteroidMesh1.geometry.dispose();
      this.asteroidMesh1 = null;
    }
    if (this.asteroidMesh2) {
      this.scene.remove(this.asteroidMesh2);
      this.asteroidMesh2.geometry.dispose();
      this.asteroidMesh2 = null;
    }
    if (this.asteroidMaterial1) {
      this.asteroidMaterial1.dispose();
      this.asteroidMaterial1 = null;
    }
    if (this.asteroidMaterial2) {
      this.asteroidMaterial2.dispose();
      this.asteroidMaterial2 = null;
    }
  }

  createAsteroidInstances() {
    this.disposeAsteroidMeshes();

    const count = Math.max(1, Math.floor(this.asteroidParams.count));
    const halfCount = Math.floor(count / 2);

    const geometry1 = this.asteroidModel1.geometry.clone();
    const geometry2 = this.asteroidModel2.geometry.clone();

    const orbitParams = new Float32Array(count * 3);
    const orbitSpeed = new Float32Array(count * 3);
    const driftParams = new Float32Array(count * 3);
    const rotationAxis1 = new Float32Array(count * 3);
    const rotationAxis2 = new Float32Array(count * 3);
    const rotationSpeeds = new Float32Array(count * 2);
    const wobbleParams = new Float32Array(count * 3);
    const scales = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;

      const randomValue = Math.pow(Math.random(), 0.4);
      const phi = (Math.PI / 2) * (1 - 0.3 * 0.8);

      const radius = lerp(
        this.asteroidParams.minRadius,
        this.asteroidParams.maxRadius,
        Math.pow(Math.random(), 0.5)
      );

      orbitParams[i * 3] = radius;
      orbitParams[i * 3 + 1] = phi;
      orbitParams[i * 3 + 2] = theta;

      const orbitSpeedVal = 0.001 + Math.random() * 0.002;
      const initialAngle = Math.random() * Math.PI * 2;
      orbitSpeed[i * 3] = orbitSpeedVal;
      orbitSpeed[i * 3 + 1] = initialAngle;
      orbitSpeed[i * 3 + 2] = 0;

      const driftSpeedVal = 0.0005 + Math.random() * 0.001;
      const driftTheta = Math.random() * Math.PI * 2;
      const driftPhi = Math.acos(2 * Math.random() - 1);
      driftParams[i * 3] = driftSpeedVal;
      driftParams[i * 3 + 1] = driftTheta;
      driftParams[i * 3 + 2] = driftPhi;

      const axis1 = new THREE.Vector3(
        Math.random() - 0.5,
        Math.random() - 0.5,
        Math.random() - 0.5
      ).normalize();
      const axis2 = new THREE.Vector3(
        Math.random() - 0.5,
        Math.random() - 0.5,
        Math.random() - 0.5
      ).normalize();

      rotationAxis1[i * 3] = axis1.x;
      rotationAxis1[i * 3 + 1] = axis1.y;
      rotationAxis1[i * 3 + 2] = axis1.z;

      rotationAxis2[i * 3] = axis2.x;
      rotationAxis2[i * 3 + 1] = axis2.y;
      rotationAxis2[i * 3 + 2] = axis2.z;

      rotationSpeeds[i * 2] = 0.2 + Math.random() * 0.8;
      rotationSpeeds[i * 2 + 1] = 0.2 + Math.random() * 0.8;

      wobbleParams[i * 3] = 0.3 + Math.random() * 1.0;
      wobbleParams[i * 3 + 1] = 0.05 + Math.random() * 0.15;
      wobbleParams[i * 3 + 2] = Math.random() * Math.PI * 2;

      scales[i] = Math.max(0.1 + this.asteroidParams.asteroidSizeFactor, 0.175);
    }

    const addInstanceAttributes = (geometry, startIdx, howMany) => {
      geometry.setAttribute(
        'aOrbitParams',
        new THREE.InstancedBufferAttribute(
          orbitParams.slice(startIdx * 3, (startIdx + howMany) * 3),
          3
        )
      );
      geometry.setAttribute(
        'aOrbitSpeed',
        new THREE.InstancedBufferAttribute(
          orbitSpeed.slice(startIdx * 3, (startIdx + howMany) * 3),
          3
        )
      );
      geometry.setAttribute(
        'aDriftParams',
        new THREE.InstancedBufferAttribute(
          driftParams.slice(startIdx * 3, (startIdx + howMany) * 3),
          3
        )
      );
      geometry.setAttribute(
        'aRotationAxis1',
        new THREE.InstancedBufferAttribute(
          rotationAxis1.slice(startIdx * 3, (startIdx + howMany) * 3),
          3
        )
      );
      geometry.setAttribute(
        'aRotationAxis2',
        new THREE.InstancedBufferAttribute(
          rotationAxis2.slice(startIdx * 3, (startIdx + howMany) * 3),
          3
        )
      );
      geometry.setAttribute(
        'aRotationSpeeds',
        new THREE.InstancedBufferAttribute(
          rotationSpeeds.slice(startIdx * 2, (startIdx + howMany) * 2),
          2
        )
      );
      geometry.setAttribute(
        'aWobbleParams',
        new THREE.InstancedBufferAttribute(
          wobbleParams.slice(startIdx * 3, (startIdx + howMany) * 3),
          3
        )
      );
      geometry.setAttribute(
        'aScale',
        new THREE.InstancedBufferAttribute(
          scales.slice(startIdx, startIdx + howMany),
          1
        )
      );
    };

    addInstanceAttributes(geometry1, 0, halfCount);
    addInstanceAttributes(geometry2, halfCount, count - halfCount);

    this.asteroidMaterial1 = this.createAsteroidMaterial(
      this.asteroidColors.type1
    );
    this.asteroidMaterial2 = this.createAsteroidMaterial(
      this.asteroidColors.type2
    );

    this.asteroidMesh1 = new THREE.InstancedMesh(
      geometry1,
      this.asteroidMaterial1,
      halfCount
    );
    this.asteroidMesh2 = new THREE.InstancedMesh(
      geometry2,
      this.asteroidMaterial2,
      count - halfCount
    );

    this.asteroidMesh1.rotation.set(
      this.nebulaTransformParams.rotationX,
      this.nebulaTransformParams.rotationY,
      this.nebulaTransformParams.rotationZ
    );
    this.asteroidMesh2.rotation.set(
      this.nebulaTransformParams.rotationX,
      this.nebulaTransformParams.rotationY,
      this.nebulaTransformParams.rotationZ
    );

    this.scene.add(this.asteroidMesh1);
    this.scene.add(this.asteroidMesh2);
  }

  updateAsteroidUniforms() {
    if (this.asteroidMaterial1) {
      const m1 = this.asteroidMaterial1.uniforms;
      m1.uOrbitSpeed.value = this.asteroidParams.orbitSpeed;
      m1.uRotationSpeed.value = this.asteroidParams.rotationSpeed;
      m1.uAmbient.value = this.asteroidUniformDefaults.uAmbient;
      m1.uDiffuseStrength.value = this.asteroidUniformDefaults.uDiffuseStrength;
      m1.uEnvMapIntensity.value = this.asteroidUniformDefaults.uEnvMapIntensity;
      m1.uEnvLightStrength.value =
        this.asteroidUniformDefaults.uEnvLightStrength;
      m1.uRoughness.value = this.asteroidUniformDefaults.uRoughness;
      m1.uReflectionStrength.value =
        this.asteroidUniformDefaults.uReflectionStrength;
      m1.uRimStrength.value = this.asteroidUniformDefaults.uRimStrength;
      m1.uRimPower.value = this.asteroidUniformDefaults.uRimPower;
      m1.uVariationScale.value = this.asteroidUniformDefaults.uVariationScale;
      m1.uVariationStrength.value =
        this.asteroidUniformDefaults.uVariationStrength;
      m1.uLightPosition.value.copy(this.asteroidUniformDefaults.uLightPosition);
    }
    if (this.asteroidMaterial2) {
      const m2 = this.asteroidMaterial2.uniforms;
      m2.uOrbitSpeed.value = this.asteroidParams.orbitSpeed;
      m2.uRotationSpeed.value = this.asteroidParams.rotationSpeed;
      m2.uAmbient.value = this.asteroidUniformDefaults.uAmbient;
      m2.uDiffuseStrength.value = this.asteroidUniformDefaults.uDiffuseStrength;
      m2.uEnvMapIntensity.value = this.asteroidUniformDefaults.uEnvMapIntensity;
      m2.uEnvLightStrength.value =
        this.asteroidUniformDefaults.uEnvLightStrength;
      m2.uRoughness.value = this.asteroidUniformDefaults.uRoughness;
      m2.uReflectionStrength.value =
        this.asteroidUniformDefaults.uReflectionStrength;
      m2.uRimStrength.value = this.asteroidUniformDefaults.uRimStrength;
      m2.uRimPower.value = this.asteroidUniformDefaults.uRimPower;
      m2.uVariationScale.value = this.asteroidUniformDefaults.uVariationScale;
      m2.uVariationStrength.value =
        this.asteroidUniformDefaults.uVariationStrength;
      m2.uLightPosition.value.copy(this.asteroidUniformDefaults.uLightPosition);
    }
  }

  updateAsteroids(deltaTime) {
    if (!this.asteroidMaterial1 || !this.asteroidMaterial2) return;

    const elapsedTime = this.clock.getElapsedTime();

    this.asteroidMaterial1.uniforms.uTime.value = elapsedTime;
    this.asteroidMaterial2.uniforms.uTime.value = elapsedTime;

    this.asteroidMesh1.rotation.y = elapsedTime * 0.02;
    this.asteroidMesh2.rotation.y = elapsedTime * 0.01;

    this.updateAsteroidUniforms();
  }

  rebuildAsteroids() {
    if (!this.asteroidModel1 || !this.asteroidModel2) return;
    this.createAsteroidInstances();
  }

  initPlanets() {
    this.planetGroup = new THREE.Group();

    this.planetGroup.rotation.set(
      this.nebulaTransformParams.rotationX,
      this.nebulaTransformParams.rotationY,
      this.nebulaTransformParams.rotationZ
    );

    this.planetGroup.position.y = this.planetParams.verticalOffset;

    this.scene.add(this.planetGroup);

    const textureLoader = new THREE.TextureLoader(this.loadingManager);

    const planetConfigs = [
      {
        name: 'Earth',
        texture: '/assets/textures/planets/1k_earth.jpg',
        size: 1.3,
        atmosphereColor: new THREE.Color(0x26e6ff),
        atmosphereIntensity: 0.7,
        rotationSpeed: 0.007,
      },
      {
        name: 'Venus',
        texture: '/assets/textures/planets/1k_venus.jpg',
        size: 1.0,
        atmosphereColor: new THREE.Color(0xff9800),
        atmosphereIntensity: 0.8,
        rotationSpeed: 0.005,
      },
      {
        name: 'Saturn',
        texture: '/assets/textures/planets/1k_saturn.jpg',
        size: 1.3,
        atmosphereColor: new THREE.Color(0xffd095),
        atmosphereIntensity: 0.6,
        rotationSpeed: 0.012,
        hasRing: true,
      },

      {
        name: 'Mars',
        texture: '/assets/textures/planets/1k_mars.jpg',
        size: 1.1,
        atmosphereColor: new THREE.Color(1.0, 0.5, 0.3),
        atmosphereIntensity: 0.4,
        rotationSpeed: 0.008,
        isMars: true,
      },
      {
        name: 'Mercury',
        texture: '/assets/textures/planets/1k_mercury_fictional.jpg',
        size: 1.2,
        atmosphereColor: new THREE.Color(0.7, 0.6, 0.5),
        atmosphereIntensity: 0.3,
        rotationSpeed: 0.01,
      },
      {
        name: 'Jupiter',
        texture: '/assets/textures/planets/1k_jupiter.jpg',
        size: 1.8,
        atmosphereColor: new THREE.Color(1.0, 0.7, 0.5),
        atmosphereIntensity: 1.0,
        rotationSpeed: 0.015,
        isJupiter: true,
      },
      {
        name: 'Neptune',
        texture: '/assets/textures/planets/1k_neptune.jpg',
        size: 1.2,
        atmosphereColor: new THREE.Color(0x8a8fff),
        atmosphereIntensity: 0.8,
        rotationSpeed: 0.009,
        isNeptune: true,
      },
      {
        name: 'Pluto',
        texture: '/assets/textures/planets/1k_pluto.jpg',
        size: 1.2,
        atmosphereColor: new THREE.Color(0xab8c6c),
        atmosphereIntensity: 0.8,
        rotationSpeed: 0.009,
        isNeptune: true,
      },
    ];

    planetConfigs.forEach((config, index) => {
      const angleStep = (Math.PI * 2) / planetConfigs.length;
      const angle = this.planetParams.startAngle + index * angleStep;

      const x = Math.cos(angle) * this.planetParams.orbitRadius;
      const z = Math.sin(angle) * this.planetParams.orbitRadius;

      const y = Math.sin(angle * 2) * this.planetParams.orbitTilt;

      this.createPlanet(
        config,
        new THREE.Vector3(x, y, z),
        textureLoader,
        angle
      );
    });
  }

  createPlanet(config, position, textureLoader, angle) {
    const geometry = new THREE.SphereGeometry(config.size, 64, 64);

    let material;
    let fragmentShader = planetFragmentShader;

    if (config.isJupiter) {
      fragmentShader = jupiterFragmentShader;
    } else if (config.isMars) {
      fragmentShader = marsFragmentShader;
    } else if (config.isNeptune) {
      fragmentShader = neptuneFragmentShader;
    }

    const uniforms = {
      uTexture: { value: textureLoader.load(config.texture) },
      uTime: { value: 0 },
      uLightPosition: { value: this.planetParams.lightPosition.clone() },
      uPlanetPosition: { value: position.clone() },
      uAtmosphereColor: { value: config.atmosphereColor },
      uAtmosphereIntensity: { value: config.atmosphereIntensity },
      uRotationSpeed: { value: config.rotationSpeed },
    };

    if (config.isJupiter) {
      uniforms.uStormIntensity = { value: 0.5 };
    }

    material = new THREE.ShaderMaterial({
      vertexShader: planetVertexShader,
      fragmentShader: fragmentShader,
      uniforms: uniforms,
      transparent: false,
    });

    const planet = new THREE.Mesh(geometry, material);
    planet.position.copy(position);
    planet.userData.config = config;
    planet.userData.angle = angle;
    planet.userData.baseY = position.y;

    if (config.hasRing) {
      const ringGeometry = new THREE.RingGeometry(
        config.size * 1.5,
        config.size * 2.8,
        128
      );
      const ringMaterial = new THREE.ShaderMaterial({
        vertexShader: saturnRingVertexShader,
        fragmentShader: saturnRingFragmentShader,
        uniforms: {
          uTime: { value: 0 },
          uLightPosition: { value: this.planetParams.lightPosition.clone() },
          uOpacity: { value: 0.7 },
          uRingColor: { value: new THREE.Color(0.9, 0.85, 0.7) },
          uRingCount: { value: 30.0 },
          uGlowIntensity: { value: 0.8 },
        },
        transparent: true,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const ring = new THREE.Mesh(ringGeometry, ringMaterial);
      ring.rotation.x = Math.PI / 2;
      planet.add(ring);
      planet.userData.ring = ring;
    }

    this.planetGroup.add(planet);
    this.planets.push(planet);
  }

  updatePlanets(elapsedTime) {
    this.planets.forEach((planet) => {
      planet.material.uniforms.uTime.value = elapsedTime;

      const rotationSpeed = planet.userData.config.rotationSpeed || 0.01;
      planet.rotation.y = elapsedTime * rotationSpeed * 2;

      if (planet.userData.ring) {
        planet.userData.ring.material.uniforms.uTime.value = elapsedTime;

        planet.userData.ring.rotation.z = elapsedTime * 0.05;
      }

      const floatSpeed = 0.3;
      const floatAmount = 0.05;
      planet.position.y =
        planet.userData.baseY +
        Math.sin(elapsedTime * floatSpeed + planet.userData.angle) *
          floatAmount;
    });
  }

  repositionPlanets() {
    this.planets.forEach((planet, index) => {
      const angleStep = (Math.PI * 2) / this.planets.length;
      const angle = this.planetParams.startAngle + index * angleStep;

      const x = Math.cos(angle) * this.planetParams.orbitRadius;
      const z = Math.sin(angle) * this.planetParams.orbitRadius;
      const y = Math.sin(angle * 2) * this.planetParams.orbitTilt;

      planet.position.set(x, y, z);
      planet.userData.angle = angle;
      planet.userData.baseY = y;
    });
  }

  updatePlanetLighting() {
    this.planets.forEach((planet) => {
      planet.material.uniforms.uLightPosition.value.copy(
        this.planetParams.lightPosition
      );
      if (planet.userData.ring) {
        planet.userData.ring.material.uniforms.uLightPosition.value.copy(
          this.planetParams.lightPosition
        );
      }
    });
  }

  initLights() {
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.3);
    this.scene.add(this.ambientLight);

    this.directionalLight = new THREE.DirectionalLight(0xffffff, 1.5);
    this.directionalLight.position.set(10, 10, 10);
    this.directionalLight.castShadow = true;
    this.scene.add(this.directionalLight);

    this.pointLight = new THREE.PointLight(0x4488ff, 2, 50);
    this.pointLight.position.set(0, 5, 0);
    this.scene.add(this.pointLight);

    this.hemisphereLight = new THREE.HemisphereLight(0x8899ff, 0x332211, 0.5);
    this.scene.add(this.hemisphereLight);
  }

  initCubeMap() {
    const cubeTextureLoader = new THREE.CubeTextureLoader(this.loadingManager);

    this.environmentMap = cubeTextureLoader.load(
      [
        '/assets/environmentMaps/2/px.png',
        '/assets/environmentMaps/2/nx.png',
        '/assets/environmentMaps/2/py.png',
        '/assets/environmentMaps/2/ny.png',
        '/assets/environmentMaps/2/pz.png',
        '/assets/environmentMaps/2/nz.png',
      ],
      () => {
        if (this.asteroidMaterial1) {
          this.asteroidMaterial1.uniforms.uEnvironmentMap.value =
            this.environmentMap;
          this.asteroidMaterial1.needsUpdate = true;
        }
        if (this.asteroidMaterial2) {
          this.asteroidMaterial2.uniforms.uEnvironmentMap.value =
            this.environmentMap;
          this.asteroidMaterial2.needsUpdate = true;
        }
      }
    );

    this.scene.environment = this.environmentMap;
  }

  initSpaceSphere() {
    this.gcanvas = document.createElement('canvas');
    this.gcanvas.width = 256;
    this.gcanvas.height = 2;
    this.gctx = this.gcanvas.getContext('2d');

    this.updateSpaceGradient();

    this.gradientTex = new THREE.CanvasTexture(this.gcanvas);
    this.gradientTex.minFilter = THREE.LinearFilter;
    this.gradientTex.magFilter = THREE.LinearFilter;
    this.gradientTex.wrapS = THREE.RepeatWrapping;
    this.gradientTex.wrapT = THREE.RepeatWrapping;
    this.gradientTex.needsUpdate = true;

    this.sphereMaterial = new THREE.ShaderMaterial({
      vertexShader: spaceVertexShader,
      fragmentShader: spaceFragmentShader,
      uniforms: {
        tScene: { value: null },
        uTime: { value: 0.0 },
        uScale: { value: this.spaceSphereParams.uScale },
        uDensity: { value: this.spaceSphereParams.uDensity },
        uOpacity: { value: this.spaceSphereParams.uOpacity },
        uGradient: { value: this.gradientTex },
        uResolution: {
          value: new THREE.Vector2(this.sizes.width, this.sizes.height),
        },
        uNoiseScale: { value: this.spaceSphereParams.uNoiseScale },
        uNoiseStrength: { value: this.spaceSphereParams.uNoiseStrength },
        uEdgeSoftness: { value: this.spaceSphereParams.uEdgeSoftness },
        uGlowIntensity: { value: this.spaceSphereParams.uGlowIntensity },
      },
      side: THREE.BackSide,
    });

    this.sphereGeo = new THREE.SphereGeometry(500, 16, 16);
    this.spaceSphere = new THREE.Mesh(this.sphereGeo, this.sphereMaterial);
    this.spaceSphere.position.set(0, 0, 0);
    this.scene.add(this.spaceSphere);
  }

  updateSpaceGradient() {
    if (!this.gctx) return;
    const w = this.gcanvas.width;
    const h = this.gcanvas.height;
    const grad = this.gctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(
      this.spaceSphereParams.stop0Pos,
      this.spaceSphereParams.stop0Color
    );
    grad.addColorStop(
      this.spaceSphereParams.stop1Pos,
      this.spaceSphereParams.stop1Color
    );
    grad.addColorStop(
      this.spaceSphereParams.stop2Pos,
      this.spaceSphereParams.stop2Color
    );
    grad.addColorStop(
      this.spaceSphereParams.stop3Pos,
      this.spaceSphereParams.stop3Color
    );
    this.gctx.clearRect(0, 0, w, h);
    this.gctx.fillStyle = grad;
    this.gctx.fillRect(0, 0, w, h);
    if (this.gradientTex) this.gradientTex.needsUpdate = true;
  }

  initGUI() {
    if (!this.gui) return;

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
    mouseFolder.add(this.parallaxParams, 'enabled').name('Enable Parallax');
    mouseFolder
      .add(this.parallaxParams, 'strength', 0, 5, 0.1)
      .name('Strength');
    mouseFolder
      .add(this.parallaxParams, 'smoothing', 0.01, 0.2, 0.01)
      .name('Smoothing');
    mouseFolder.close();

    const asteroidsFolder = this.gui.addFolder('Asteroids');

    const distributionFolder = asteroidsFolder.addFolder('Distribution');
    distributionFolder
      .add(this.asteroidParams, 'count', 1, 1000, 1)
      .name('Count')
      .onChange(() => this.rebuildAsteroids());
    distributionFolder
      .add(this.asteroidParams, 'minRadius', 1, 200, 1)
      .name('Min Radius')
      .onChange(() => this.rebuildAsteroids());
    distributionFolder
      .add(this.asteroidParams, 'maxRadius', 1, 400, 1)
      .name('Max Radius')
      .onChange(() => this.rebuildAsteroids());
    distributionFolder
      .add(this.asteroidParams, 'verticalSpread', 0, 100, 1)
      .name('Vertical Spread')
      .onChange(() => this.rebuildAsteroids());
    distributionFolder
      .add(this.asteroidParams, 'asteroidSizeFactor', 0.1, 2.0, 0.01)
      .name('Size factor')
      .onChange(() => this.rebuildAsteroids());
    distributionFolder.close();

    const motionFolder = asteroidsFolder.addFolder('Motion');
    motionFolder
      .add(this.asteroidParams, 'orbitSpeed', 0, 1, 0.001)
      .name('Orbit Speed');
    motionFolder
      .add(this.asteroidParams, 'rotationSpeed', 0, 5, 0.01)
      .name('Rotation Speed');
    motionFolder.close();

    const colorFolder = asteroidsFolder.addFolder('Colors');
    colorFolder
      .addColor(this.asteroidColors, 'type1')
      .name('Type 1 Color')
      .onChange((v) => {
        if (this.asteroidMaterial1) {
          this.asteroidMaterial1.uniforms.uBaseColor.value.set(v);
        }
      });
    colorFolder
      .addColor(this.asteroidColors, 'type2')
      .name('Type 2 Color')
      .onChange((v) => {
        if (this.asteroidMaterial2) {
          this.asteroidMaterial2.uniforms.uBaseColor.value.set(v);
        }
      });
    colorFolder.close();

    const lightingFolder = asteroidsFolder.addFolder('Lighting & Surface');

    lightingFolder
      .add(this.asteroidUniformDefaults, 'uAmbient', 0, 1, 0.01)
      .name('Ambient')
      .onChange(() => this.updateAsteroidUniforms());
    lightingFolder
      .add(this.asteroidUniformDefaults, 'uDiffuseStrength', 0, 2, 0.01)
      .name('Diffuse Strength')
      .onChange(() => this.updateAsteroidUniforms());
    lightingFolder
      .add(this.asteroidUniformDefaults, 'uEnvMapIntensity', 0, 3, 0.01)
      .name('Env Map Intensity')
      .onChange(() => this.updateAsteroidUniforms());
    lightingFolder
      .add(this.asteroidUniformDefaults, 'uEnvLightStrength', 0, 1, 0.01)
      .name('Env Light Strength')
      .onChange(() => this.updateAsteroidUniforms());

    lightingFolder
      .add(this.asteroidUniformDefaults, 'uRoughness', 0, 1, 0.01)
      .name('Roughness')
      .onChange(() => this.updateAsteroidUniforms());

    lightingFolder
      .add(this.asteroidUniformDefaults, 'uReflectionStrength', 0, 1, 0.01)
      .name('Reflection Strength')
      .onChange(() => this.updateAsteroidUniforms());

    lightingFolder
      .add(this.asteroidUniformDefaults, 'uRimStrength', 0, 1, 0.01)
      .name('Rim Strength')
      .onChange(() => this.updateAsteroidUniforms());

    lightingFolder
      .add(this.asteroidUniformDefaults, 'uRimPower', 0, 10, 0.1)
      .name('Rim Power')
      .onChange(() => this.updateAsteroidUniforms());

    const lightPosFolder = lightingFolder.addFolder('Light Position');
    lightPosFolder
      .add(this.asteroidUniformDefaults.uLightPosition, 'x', -100, 100, 0.5)
      .name('X')
      .onChange(() => this.updateAsteroidUniforms());
    lightPosFolder
      .add(this.asteroidUniformDefaults.uLightPosition, 'y', -100, 100, 0.5)
      .name('Y')
      .onChange(() => this.updateAsteroidUniforms());
    lightPosFolder
      .add(this.asteroidUniformDefaults.uLightPosition, 'z', -100, 100, 0.5)
      .name('Z')
      .onChange(() => this.updateAsteroidUniforms());
    lightPosFolder.close();

    const surfaceFolder = asteroidsFolder.addFolder('Surface Variation');
    surfaceFolder
      .add(this.asteroidUniformDefaults, 'uVariationScale', 1, 50, 1)
      .name('Variation Scale')
      .onChange(() => this.updateAsteroidUniforms());
    surfaceFolder
      .add(this.asteroidUniformDefaults, 'uVariationStrength', 0, 1, 0.01)
      .name('Variation Strength')
      .onChange(() => this.updateAsteroidUniforms());
    surfaceFolder.close();

    asteroidsFolder.close();

    const planetsFolder = this.gui.addFolder('Planets');

    const planetOrbitFolder = planetsFolder.addFolder('Orbit Configuration');
    planetOrbitFolder
      .add(this.planetParams, 'orbitRadius', 5, 30, 0.5)
      .name('Orbit Radius')
      .onChange(() => this.repositionPlanets());
    planetOrbitFolder
      .add(this.planetParams, 'startAngle', -Math.PI, Math.PI, 0.1)
      .name('Start Angle')
      .onChange(() => this.repositionPlanets());
    planetOrbitFolder
      .add(this.planetParams, 'verticalOffset', -10, 10, 0.5)
      .name('Vertical Offset')
      .onChange((v) => {
        if (this.planetGroup) this.planetGroup.position.y = v;
      });
    planetOrbitFolder
      .add(this.planetParams, 'orbitTilt', 0, 2, 0.05)
      .name('Orbit Tilt')
      .onChange(() => this.repositionPlanets());
    planetOrbitFolder.close();

    const planetLightFolder = planetsFolder.addFolder('Light Position');
    planetLightFolder
      .add(this.planetParams.lightPosition, 'x', -100, 100, 1)
      .name('X')
      .onChange(() => this.updatePlanetLighting());
    planetLightFolder
      .add(this.planetParams.lightPosition, 'y', -100, 100, 1)
      .name('Y')
      .onChange(() => this.updatePlanetLighting());
    planetLightFolder
      .add(this.planetParams.lightPosition, 'z', -100, 100, 1)
      .name('Z')
      .onChange(() => this.updatePlanetLighting());
    planetLightFolder.close();

    const saturnPlanet = this.planets.find(
      (p) => p.userData.config.name === 'Saturn'
    );
    if (saturnPlanet && saturnPlanet.userData.ring) {
      const ringFolder = planetsFolder.addFolder('Saturn Ring');
      const ringUniforms = saturnPlanet.userData.ring.material.uniforms;

      ringFolder
        .add(ringUniforms.uRingCount, 'value', 5, 30, 1)
        .name('Ring Count');
      ringFolder
        .add(ringUniforms.uGlowIntensity, 'value', 0, 2, 0.1)
        .name('Glow Intensity');
      ringFolder
        .add(ringUniforms.uOpacity, 'value', 0, 1, 0.05)
        .name('Opacity');
      ringFolder
        .addColor({ color: '#e6d9b3' }, 'color')
        .name('Ring Color')
        .onChange((v) => {
          ringUniforms.uRingColor.value.set(v);
        });
      ringFolder.close();
    }

    planetsFolder.close();

    const spaceFolder = this.gui.addFolder('Space Sphere');

    const gradientFolder = spaceFolder.addFolder('Gradient Color Stops');
    gradientFolder
      .addColor(this.spaceSphereParams, 'stop0Color')
      .name('Stop 0 Color')
      .onChange(() => {
        this.updateSpaceGradient();
      });
    gradientFolder
      .add(this.spaceSphereParams, 'stop0Pos', 0, 1, 0.01)
      .name('Stop 0 Pos')
      .onChange(() => {
        this.updateSpaceGradient();
      });
    gradientFolder
      .addColor(this.spaceSphereParams, 'stop1Color')
      .name('Stop 1 Color')
      .onChange(() => {
        this.updateSpaceGradient();
      });
    gradientFolder
      .add(this.spaceSphereParams, 'stop1Pos', 0, 1, 0.01)
      .name('Stop 1 Pos')
      .onChange(() => {
        this.updateSpaceGradient();
      });
    gradientFolder
      .addColor(this.spaceSphereParams, 'stop2Color')
      .name('Stop 2 Color')
      .onChange(() => {
        this.updateSpaceGradient();
      });
    gradientFolder
      .add(this.spaceSphereParams, 'stop2Pos', 0, 1, 0.01)
      .name('Stop 2 Pos')
      .onChange(() => {
        this.updateSpaceGradient();
      });
    gradientFolder
      .addColor(this.spaceSphereParams, 'stop3Color')
      .name('Stop 3 Color')
      .onChange(() => {
        this.updateSpaceGradient();
      });
    gradientFolder
      .add(this.spaceSphereParams, 'stop3Pos', 0, 1, 0.01)
      .name('Stop 3 Pos')
      .onChange(() => {
        this.updateSpaceGradient();
      });

    const sphereUniformsFolder = spaceFolder.addFolder('Uniforms');
    sphereUniformsFolder
      .add(this.spaceSphereParams, 'uScale', 0.1, 10, 0.01)
      .name('Scale')
      .onChange((v) => {
        if (this.sphereMaterial && this.sphereMaterial.uniforms.uScale)
          this.sphereMaterial.uniforms.uScale.value = v;
      });
    sphereUniformsFolder
      .add(this.spaceSphereParams, 'uDensity', 0, 2, 0.01)
      .name('Density')
      .onChange((v) => {
        if (this.sphereMaterial && this.sphereMaterial.uniforms.uDensity)
          this.sphereMaterial.uniforms.uDensity.value = v;
      });
    sphereUniformsFolder
      .add(this.spaceSphereParams, 'uOpacity', 0, 1, 0.01)
      .name('Opacity')
      .onChange((v) => {
        if (this.sphereMaterial && this.sphereMaterial.uniforms.uOpacity)
          this.sphereMaterial.uniforms.uOpacity.value = v;
      });

    sphereUniformsFolder
      .add(this.spaceSphereParams, 'uNoiseScale', 0.1, 10, 0.01)
      .name('Noise Scale')
      .onChange((v) => {
        if (this.sphereMaterial && this.sphereMaterial.uniforms.uNoiseScale)
          this.sphereMaterial.uniforms.uNoiseScale.value = v;
      });
    sphereUniformsFolder
      .add(this.spaceSphereParams, 'uNoiseStrength', 0, 5, 0.01)
      .name('Noise Strength')
      .onChange((v) => {
        if (this.sphereMaterial && this.sphereMaterial.uniforms.uNoiseStrength)
          this.sphereMaterial.uniforms.uNoiseStrength.value = v;
      });

    sphereUniformsFolder
      .add(this.spaceSphereParams, 'uEdgeSoftness', 0, 2, 0.01)
      .name('Edge Softness')
      .onChange((v) => {
        if (this.sphereMaterial && this.sphereMaterial.uniforms.uEdgeSoftness)
          this.sphereMaterial.uniforms.uEdgeSoftness.value = v;
      });

    sphereUniformsFolder
      .add(this.spaceSphereParams, 'uGlowIntensity', 0, 5, 0.01)
      .name('Glow Intensity')
      .onChange((v) => {
        if (this.sphereMaterial && this.sphereMaterial.uniforms.uGlowIntensity)
          this.sphereMaterial.uniforms.uGlowIntensity.value = v;
      });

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
    spaceFolder.close();
    gradientFolder.close();
    sphereUniformsFolder.close();
  }

  initCamera() {
    this.camera = new THREE.PerspectiveCamera(
      45,
      this.sizes.width / this.sizes.height,
      0.1,
      1000
    );
    this.camera.position.set(-26.7, 2.95, 10.2);
    this.camera.lookAt(0, 2.5, 0);
    this.scene.add(this.camera);

    this.initialCameraPosition = this.camera.position.clone();
    this.updateCameraForAspectRatio();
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
    this.scene.background = null;
  }

  initRayCaster() {
    this.rayCaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.targetPoint = new THREE.Vector3();
    this.smoothPoint = new THREE.Vector3();
  }

  initControls() {
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.target.set(0, 2.5, 0);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.enableRotate = false;
    this.controls.dampingFactor = 0.05;
    this.controls.minDistance = 1;
    this.controls.maxDistance = 100;
    this.controls.update();
  }

  initEventListeners() {
    window.addEventListener('resize', () => this.handleResizeThrottled());
    window.addEventListener('mousemove', (e) => this.handleMouseMove(e));
    this.rayCasterEvent();
  }

  handleMouseMove(event) {
    this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    if (this.parallaxParams.enabled) {
      this.targetCameraOffset.x =
        this.mouse.x * this.parallaxParams.strength * 0.5;
      this.targetCameraOffset.y = -this.mouse.y * this.parallaxParams.strength;
    } else {
      this.targetCameraOffset.x = 0;
      this.targetCameraOffset.y = 0;
    }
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

  handleResizeThrottled() {
    if (this.resizeTimeout) {
      clearTimeout(this.resizeTimeout);
    }

    this.resizeTimeout = setTimeout(() => {
      this.handleResize();
    }, 150);
  }

  updateCameraForAspectRatio() {
    const currentRatio = this.sizes.width / this.sizes.height;
    this.ratioOverflow = Math.max(1, this.idealRatio / currentRatio) - 1;

    const baseDistance = this.initialCameraPosition.length();
    const additionalDistance = baseDistance * this.ratioOverflow * 0.5;
    
    const direction = this.initialCameraPosition.clone().normalize();
    const newDistance = baseDistance + additionalDistance;
    
    this.adjustedCameraPosition = direction.multiplyScalar(newDistance);
    
    if (!this.parallaxParams.enabled) {
      this.camera.position.copy(this.adjustedCameraPosition);
    }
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
    if (this.skyMaterial && this.skyMaterial.uniforms.uResolution) {
      this.skyMaterial.uniforms.uResolution.value.set(
        this.sizes.width,
        this.sizes.height
      );
    }

    this.updateCameraForAspectRatio();
  }

  animate() {
    const elapsedTime = this.clock.getElapsedTime();
    const deltaTime = this.clock.getDelta();

    this.nebulaMaterial.uniforms.uTime.value = elapsedTime;

    this.starsMaterial.uniforms.uTime.value = elapsedTime;

    this.smoothPoint.lerp(
      this.targetPoint,
      this.mouseSmoothingParams.lerpFactor
    );
    this.starsMaterial.uniforms.uMouse.value = this.smoothPoint;

    this.ambientStarsMaterial.uniforms.uTime.value = elapsedTime;

    this.sphereMaterial.uniforms.uTime.value = elapsedTime;

    if (this.nebulaMesh) {
      const localY = new THREE.Vector3(0, -1.0, 0);
      localY.applyQuaternion(this.nebulaMesh.quaternion);
      this.nebulaMesh.rotateOnWorldAxis(
        localY,
        this.nebulaShaderParams.rotationSpeed
      );
    }

    this.updateAsteroids(deltaTime);
    this.updatePlanets(elapsedTime);

    if (this.parallaxParams.enabled && this.initialCameraPosition) {
      const parallaxMultiplier = 1 / (1 + this.ratioOverflow * 0.5);
      const adjustedStrength = this.parallaxParams.strength * parallaxMultiplier;
      
      const parallaxX = this.mouse.x * adjustedStrength;
      const parallaxY = -this.mouse.y * adjustedStrength;

      const cameraRight = new THREE.Vector3();
      const cameraUp = new THREE.Vector3();
      this.camera.matrix.extractBasis(
        cameraRight,
        cameraUp,
        new THREE.Vector3()
      );

      const targetPosition = new THREE.Vector3();
      const basePosition = this.adjustedCameraPosition || this.initialCameraPosition;
      targetPosition.copy(basePosition);
      targetPosition.addScaledVector(cameraRight, parallaxX);
      targetPosition.addScaledVector(cameraUp, parallaxY);

      this.camera.position.lerp(targetPosition, 0.05);
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    if (this.statsNative) {
      this.statsNative.update();
    }

    window.requestAnimationFrame(() => this.animate());
  }

  startAnimationLoop() {
    this.animate();
  }
}

new SpaceRenderer();
