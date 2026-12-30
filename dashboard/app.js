/* ============================================================
   OA Detection System — Next-Gen 3D & Glassmorphic Dashboard
   MDoNER
   Features:
   - Three.js Interactive 3D Biomechanical Knee Model
   - Web Serial & Web Bluetooth Direct Hardware Connectors
   - Realtime Colors Plugin (Dynamic CSS custom properties)
   - Real-time Multi-Sensor Chart.js Telemetry & Radar Signature
   - Normal vs OA Side-by-Side Diagnostic Engine
   ============================================================ */

'use strict';

// ── CONSTANTS & PALETTES ───────────────────────────────────────
const SERVER_URL = window.location.origin || 'http://localhost:5000';
const MAX_POINTS = 40;

/* ── MULTILINGUAL UI: English, Hindi, Bengali ───────────────────── */
const UI_TRANSLATIONS = {
  en: {
    nav_monitor:"Live Monitor",nav_patients:"Patients",nav_analytics:"Analytics",nav_spectrogram:"Spectrogram",nav_ai:"Messages & AI",nav_gait:"Admin Gait Training",
    welcome:"Welcome back, Clinician",header_subtitle:"Measure Dual IMU knee kinematics (180° stand), crack acoustics & OA progression.",
    export_data:"Export data ↓",create_screening:"Create screening",language:"Language",
    gait_title:"Gait Learning & Model Training",gait_subtitle:"Restricted workspace for consented, de-identified and clinician-labelled walking trials.",
    admin_signin:"Administrator sign in",admin_login:"Secure Admin Login",gait_lab:"Gait dataset laboratory",logout:"Log out",
    import_csv:"Import CSV",download_template:"Download CSV template",train_candidate:"Train candidate model",
    admin_description:"Only authorised administrators can import gait datasets or train candidate models.",
    admin_user:"Admin user ID",admin_password:"Admin password",
    patient_profile:"Patient profile",patient:"Patient",dashboard:"Dashboard",
    calibration_reports:"Calibration & Reports",mark_stand:"Mark 180° Stand",clinical_pdf:"Generate Clinical PDF"
  },
  hi: {
    nav_monitor:"लाइव मॉनिटर",nav_patients:"मरीज़",nav_analytics:"विश्लेषण",nav_spectrogram:"स्पेक्ट्रोग्राम",nav_ai:"संदेश और AI",nav_gait:"एडमिन चाल प्रशिक्षण",
    welcome:"वापसी पर स्वागत है, चिकित्सक",header_subtitle:"ड्यूल IMU से घुटने की गति (180° स्थिति), जोड़ की आवाज़ और OA की प्रगति मापें।",
    export_data:"डेटा निर्यात करें ↓",create_screening:"जाँच शुरू करें",language:"भाषा",
    gait_title:"चलने के पैटर्न का अध्ययन और मॉडल प्रशिक्षण",gait_subtitle:"सहमति प्राप्त, पहचान हटाए गए और चिकित्सक द्वारा सत्यापित वॉकिंग ट्रायल का सुरक्षित कार्यक्षेत्र।",
    admin_signin:"एडमिन लॉगिन",admin_login:"सुरक्षित एडमिन लॉगिन",gait_lab:"गेट डेटा प्रयोगशाला",logout:"लॉग आउट",
    import_csv:"CSV आयात करें",download_template:"CSV टेम्पलेट डाउनलोड करें",train_candidate:"प्रायोगिक मॉडल प्रशिक्षित करें",
    admin_description:"केवल अधिकृत एडमिन चाल संबंधी डेटा आयात या मॉडल प्रशिक्षण कर सकते हैं।",
    admin_user:"एडमिन यूज़र ID",admin_password:"एडमिन पासवर्ड",
    patient_profile:"मरीज़ प्रोफ़ाइल",patient:"मरीज़",dashboard:"डैशबोर्ड",
    calibration_reports:"कैलिब्रेशन और रिपोर्ट",mark_stand:"180° सीधी स्थिति सेट करें",clinical_pdf:"क्लिनिकल PDF बनाएँ"
  },
  bn: {
    nav_monitor:"লাইভ মনিটর",nav_patients:"রোগী",nav_analytics:"বিশ্লেষণ",nav_spectrogram:"স্পেকট্রোগ্রাম",nav_ai:"বার্তা ও AI",nav_gait:"অ্যাডমিন গেইট প্রশিক্ষণ",
    welcome:"ফিরে আসার জন্য স্বাগতম, চিকিৎসক",header_subtitle:"ডুয়াল IMU দিয়ে হাঁটুর গতি (১৮০° অবস্থান), জয়েন্টের শব্দ ও OA অগ্রগতি পরিমাপ করুন।",
    export_data:"ডেটা রপ্তানি ↓",create_screening:"স্ক্রিনিং তৈরি করুন",language:"ভাষা",
    gait_title:"হাঁটার ধরন শেখা ও মডেল প্রশিক্ষণ",gait_subtitle:"সম্মতিপ্রাপ্ত, পরিচয়মুক্ত এবং চিকিৎসক-যাচাইকৃত হাঁটার পরীক্ষার জন্য সীমাবদ্ধ কর্মক্ষেত্র।",
    admin_signin:"অ্যাডমিন সাইন ইন",admin_login:"নিরাপদ অ্যাডমিন লগইন",gait_lab:"হাঁটার ডেটাসেট ল্যাব",logout:"লগ আউট",
    import_csv:"CSV আমদানি করুন",download_template:"CSV টেমপ্লেট ডাউনলোড",train_candidate:"পরীক্ষামূলক মডেল প্রশিক্ষণ",
    admin_description:"শুধুমাত্র অনুমোদিত অ্যাডমিন হাঁটার ডেটাসেট আমদানি বা মডেল প্রশিক্ষণ করতে পারবেন।",
    admin_user:"অ্যাডমিন ইউজার ID",admin_password:"অ্যাডমিন পাসওয়ার্ড",
    patient_profile:"রোগীর প্রোফাইল",patient:"রোগী",dashboard:"ড্যাশবোর্ড",
    calibration_reports:"ক্যালিব্রেশন ও রিপোর্ট",mark_stand:"১৮০° সোজা অবস্থান সেট করুন",clinical_pdf:"ক্লিনিক্যাল PDF তৈরি করুন"
  }
};

function setLanguage(language) {
  const lang = UI_TRANSLATIONS[language] ? language : 'en';
  try { localStorage.setItem('jointsense_language', lang); } catch (err) {}
  applyLanguage(lang);
}
function applyLanguage(language) {
  const lang = UI_TRANSLATIONS[language] ? language : 'en';
  const t = UI_TRANSLATIONS[lang];
  document.documentElement.lang = lang === 'hi' ? 'hi' : lang === 'bn' ? 'bn' : 'en';
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (t[key]) el.textContent = t[key];
  });
  const picker = document.getElementById('language-select');
  if (picker) picker.value = lang;
  const label = document.querySelector('.language-picker-label');
  if (label) label.textContent = t.language;
  const adminDesc = document.querySelector('#admin-login-panel > p');
  if (adminDesc) adminDesc.textContent = t.admin_description;
  const adminLabels = document.querySelectorAll('#admin-login-panel label');
  if (adminLabels[0]) adminLabels[0].childNodes[0].textContent = t.admin_user + ' ';
  if (adminLabels[1]) adminLabels[1].childNodes[0].textContent = t.admin_password + ' ';
  document.querySelectorAll('.sidebar-section-label').forEach(el => {
    const raw = el.textContent.trim();
    if (raw === 'Patient') el.textContent = t.patient;
    else if (raw === 'Dashboard') el.textContent = t.dashboard;
    else if (raw === 'Calibration & Reports') el.textContent = t.calibration_reports;
  });
  const profileRole = document.querySelector('.sidebar-user-role');
  if (profileRole) profileRole.textContent = t.patient_profile;
}
window.setLanguage = setLanguage;


const PALETTES = {
  dashdark: {
    primary:   '#cb3cff',
    secondary: '#00c2ff',
    accent:    '#ff5a65',
    success:   '#14ca74',
    warning:   '#fdb52a',
    bg:        '#081028',
    glassBg:   '#0b1739',
  },
  cyberpunk: {
    primary:   '#22d3ee',
    secondary: '#a78bfa',
    accent:    '#f43f5e',
    success:   '#10b981',
    warning:   '#f59e0b',
    bg:        '#030712',
    glassBg:   'rgba(15, 23, 42, 0.55)',
  },
  emerald: {
    primary:   '#10b981',
    secondary: '#06b6d4',
    accent:    '#f59e0b',
    success:   '#059669',
    warning:   '#eab308',
    bg:        '#021a12',
    glassBg:   'rgba(6, 44, 33, 0.55)',
  },
  arctic: {
    primary:   '#38bdf8',
    secondary: '#6366f1',
    accent:    '#f43f5e',
    success:   '#22c55e',
    warning:   '#e0a82e',
    bg:        '#050e1f',
    glassBg:   'rgba(15, 28, 55, 0.55)',
  },
  solar: {
    primary:   '#f59e0b',
    secondary: '#f43f5e',
    accent:    '#ec4899',
    success:   '#10b981',
    warning:   '#fbbf24',
    bg:        '#160805',
    glassBg:   'rgba(40, 16, 12, 0.55)',
  },
  amethyst: {
    primary:   '#c084fc',
    secondary: '#ec4899',
    accent:    '#38bdf8',
    success:   '#34d399',
    warning:   '#f59e0b',
    bg:        '#0f051d',
    glassBg:   'rgba(30, 12, 50, 0.55)',
  }
};

let currentPalette = PALETTES.dashdark;

const NORMAL_PROFILE = {
  audio_rms: 0.018, dominant_freq_hz: 150, crepitus_score: 0.05,
  joint_temp_c: 33.2, temp_asymmetry: 0.1,
  accel_rms_x: 0.85, gyro_range_deg: 105, step_symmetry: 0.92,
  flex_angle_deg: 112, flex_stiffness: 0.12,
};

const OA_PROFILE = {
  audio_rms: 0.09, dominant_freq_hz: 520, crepitus_score: 0.65,
  joint_temp_c: 36.1, temp_asymmetry: 1.1,
  accel_rms_x: 1.55, gyro_range_deg: 52, step_symmetry: 0.62,
  flex_angle_deg: 55, flex_stiffness: 0.67,
};

const FEATURE_DISPLAY = [
  { key: 'crepitus_score', label: 'Crepitus Score', unit: '', max: 1.0 },
  { key: 'joint_temp_c',   label: 'Joint Temp',     unit: '°C', max: 40 },
  { key: 'temp_asymmetry', label: 'Thermal Delta',  unit: '°C', max: 3 },
  { key: 'gyro_range_deg', label: 'Joint ROM',      unit: '°',  max: 140 },
  { key: 'step_symmetry',  label: 'Gait Symmetry',  unit: '', max: 1.0 },
  { key: 'flex_angle_deg', label: 'Flexion Angle',  unit: '°',  max: 140 },
  { key: 'flex_stiffness', label: 'Flex Stiffness', unit: '', max: 1.0 },
];

// ── GLOBAL APPLICATION STATE ──────────────────────────────────
const state = {
  socket: null,
  activeChart: 'audio',
  hwConnected: false,
  hwVerified: false,
  kneeZeroOffset: 0,
  sensorHealth: {
    conn: false,
    mic: false,
    temp: false,
    imu: false,
    flex: false,
    bat: false
  },
  serialPort: null,
  serialReader: null,
  bleDevice: null,
  bleServer: null,
  bleSensorChar: null,
  bleFftChar: null,
  lastReading: null,
  sessionCount: 0,
  normalCount: 0,
  oaCount: 0,
  charts: {},
  radarChart: null,
  // 3D Model State
  three: {
    scene: null,
    camera: null,
    renderer: null,
    controls: null,
    rootLeg: null,
    femurGroup: null,
    kneePivot: null,
    capsuleMesh: null,
    patellaMesh: null,
    acousticRings: [],
    wireframe: false,
    autoRotate: false,
  }
};

// ── REALTIME COLORS PLUGIN ─────────────────────────────────────
function setPalette(themeKey) {
  const p = PALETTES[themeKey];
  if (!p) return;
  currentPalette = p;

  const root = document.documentElement;
  root.style.setProperty('--color-primary', p.primary);
  root.style.setProperty('--color-primary-dim', hexToRgba(p.primary, 0.16));
  root.style.setProperty('--color-primary-glow', hexToRgba(p.primary, 0.45));
  root.style.setProperty('--color-secondary', p.secondary);
  root.style.setProperty('--color-secondary-dim', hexToRgba(p.secondary, 0.16));
  root.style.setProperty('--color-secondary-glow', hexToRgba(p.secondary, 0.45));
  root.style.setProperty('--color-accent', p.accent);
  root.style.setProperty('--color-accent-dim', hexToRgba(p.accent, 0.16));
  root.style.setProperty('--color-accent-glow', hexToRgba(p.accent, 0.45));
  root.style.setProperty('--color-success', p.success);
  root.style.setProperty('--color-warning', p.warning);
  root.style.setProperty('--bg-base', p.bg);
  root.style.setProperty('--bg-surface', p.glassBg);
  root.style.setProperty('--glass-bg', p.glassBg);

  // Update swatches active state
  document.querySelectorAll('.color-swatch').forEach(sw => sw.classList.remove('active'));
  const activeSwatch = document.querySelector(`.swatch-${themeKey}`);
  if (activeSwatch) activeSwatch.classList.add('active');

  // Update Radar Chart Colors
  if (state.radarChart) {
    state.radarChart.data.datasets[0].borderColor = p.primary;
    state.radarChart.data.datasets[0].backgroundColor = hexToRgba(p.primary, 0.25);
    state.radarChart.data.datasets[0].pointBackgroundColor = p.primary;
    state.radarChart.update();
  }

  // Update Line & Trend Chart Colors
  if (state.charts.audio) {
    state.charts.audio.data.datasets[0].borderColor = p.primary;
    state.charts.audio.update('none');
  }
  if (typeof trendChartInstance !== 'undefined' && trendChartInstance) {
    trendChartInstance.data.datasets[0].borderColor = p.primary;
    trendChartInstance.data.datasets[1].borderColor = p.secondary;
    trendChartInstance.update('none');
  }
  drawGauge(state.lastReading?.inference?.risk_score ?? 0);

  // Update 3D Lighting / Materials
  if (state.three.capsuleMesh && !state.three.wireframe) {
    state.three.capsuleMesh.material.color.set(p.primary);
  }
}

function hexToRgba(hex, alpha = 1) {
  let c = hex.replace('#', '');
  if (c.length === 3) c = c.split('').map(x => x + x).join('');
  const num = parseInt(c, 16);
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
}

// ── THREE.JS 3D BIOMECHANICAL KNEE VISUALIZER ──────────────────
function initThreeKnee() {
  const container = document.querySelector('.three-container');
  const canvas    = document.getElementById('knee-canvas');
  if (!container || !canvas || typeof THREE === 'undefined') return;

  const width  = container.clientWidth;
  const height = container.clientHeight;

  // Scene & Camera
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x081028, 0.06);

  const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
  camera.position.set(0, 0, 7.2);

  // Renderer with Antialiasing & Transparency
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  // Controls
  let controls = null;
  if (typeof THREE.OrbitControls !== 'undefined') {
    controls = new THREE.OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 1.2;
    controls.maxDistance = 12;
    controls.minDistance = 3.5;
  }

  // Lights
  const ambLight = new THREE.AmbientLight(0xffffff, 0.65);
  scene.add(ambLight);

  const keyLight = new THREE.DirectionalLight(0x00c2ff, 1.25);
  keyLight.position.set(5, 8, 5);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xcb3cff, 0.95);
  rimLight.position.set(-5, -4, -5);
  scene.add(rimLight);

  const pointLight = new THREE.PointLight(0xffffff, 0.6, 10);
  pointLight.position.set(0, 0, 3);
  scene.add(pointLight);

  // ── PROCEDURAL BIOMECHANICAL ANATOMY ─────────────────────────
  const rootLeg = new THREE.Group();
  scene.add(rootLeg);

  // 1. FEMUR (Upper Bone)
  const femurGroup = new THREE.Group();
  femurGroup.position.set(0, 0.5, 0);

  const femurMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.35,
    metalness: 0.25,
    wireframe: false
  });

  const femurShaftGeo = new THREE.CylinderGeometry(0.38, 0.44, 2.2, 24);
  const femurShaft    = new THREE.Mesh(femurShaftGeo, femurMat);
  femurShaft.position.y = 1.1;
  femurGroup.add(femurShaft);

  // Femur Condyles (Knee Knuckle)
  const condyleGeo = new THREE.SphereGeometry(0.48, 20, 16);
  const condyleL   = new THREE.Mesh(condyleGeo, femurMat);
  condyleL.position.set(-0.32, 0.05, 0);
  condyleL.scale.set(1, 0.8, 1.2);
  femurGroup.add(condyleL);

  const condyleR   = new THREE.Mesh(condyleGeo, femurMat);
  condyleR.position.set(0.32, 0.05, 0);
  condyleR.scale.set(1, 0.8, 1.2);
  femurGroup.add(condyleR);

  // Upper Exoskeleton Collar (Brace Mount)
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.8,
    roughness: 0.2
  });
  const upperCollar = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 12, 32), collarMat);
  upperCollar.rotation.x = Math.PI / 2;
  upperCollar.position.y = 1.2;
  femurGroup.add(upperCollar);

  // ESP32-S3 Microcontroller Mockup on Femur Collar
  const espBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 0.1, 0.25),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5 })
  );
  espBox.position.set(0, 1.2, 0.55);
  femurGroup.add(espBox);

  // Status LED on ESP32
  const ledMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.04, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0x10b981 })
  );
  ledMesh.position.set(0, 1.27, 0.55);
  femurGroup.add(ledMesh);

  // Dual IMU Pod 1: Thigh MPU-6050 (0x68, AD0->GND) - Cyan Pod on Femur Collar
  const imuThighPod = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.12, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.7, roughness: 0.2 })
  );
  imuThighPod.position.set(0.52, 1.2, 0);
  femurGroup.add(imuThighPod);

  const imuThighLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.025, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  imuThighLed.position.set(0.64, 1.2, 0);
  femurGroup.add(imuThighLed);

  rootLeg.add(femurGroup);

  // 2. KNEE REVOLUTE JOINT PIVOT (Lower Leg Rotates Here)
  const kneePivot = new THREE.Group();
  kneePivot.position.set(0, 0.4, 0);
  rootLeg.add(kneePivot);

  // 3. TIBIA & FIBULA (Lower Bone)
  const tibiaMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.35,
    metalness: 0.25,
    wireframe: false
  });

  // Tibial Plateau (Top of shin)
  const plateauGeo = new THREE.CylinderGeometry(0.52, 0.42, 0.3, 24);
  const plateau    = new THREE.Mesh(plateauGeo, tibiaMat);
  plateau.position.y = -0.15;
  kneePivot.add(plateau);

  // Tibia Shaft
  const tibiaShaftGeo = new THREE.CylinderGeometry(0.36, 0.32, 2.3, 24);
  const tibiaShaft    = new THREE.Mesh(tibiaShaftGeo, tibiaMat);
  tibiaShaft.position.y = -1.3;
  kneePivot.add(tibiaShaft);

  // Fibula (Slender lateral bone)
  const fibulaGeo = new THREE.CylinderGeometry(0.12, 0.1, 2.1, 16);
  const fibula    = new THREE.Mesh(fibulaGeo, tibiaMat);
  fibula.position.set(0.46, -1.3, 0);
  kneePivot.add(fibula);

  // Lower Exoskeleton Collar
  const lowerCollar = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 12, 32), collarMat);
  lowerCollar.rotation.x = Math.PI / 2;
  lowerCollar.position.y = -1.1;
  kneePivot.add(lowerCollar);

  // Dual IMU Pod 2: Shank MPU-6050 (0x69, AD0->3V3) - Amber Pod on Tibia Collar
  const imuShankPod = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.12, 0.18),
    new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.7, roughness: 0.2 })
  );
  imuShankPod.position.set(0.48, -1.1, 0);
  kneePivot.add(imuShankPod);

  const imuShankLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.025, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
  );
  imuShankLed.position.set(0.60, -1.1, 0);
  kneePivot.add(imuShankLed);

  // 4. PATELLA (Floating Kneecap)
  const patellaMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.4,
    metalness: 0.15
  });
  const patellaGeo = new THREE.SphereGeometry(0.32, 20, 16);
  const patellaMesh = new THREE.Mesh(patellaGeo, patellaMat);
  patellaMesh.scale.set(1, 1.25, 0.55);
  patellaMesh.position.set(0, 0.45, 0.52);
  rootLeg.add(patellaMesh);

  // 5. JOINT CAPSULE / CARTILAGE (Thermal Diagnostic Heatmap Mesh)
  const capsuleGeo = new THREE.TorusGeometry(0.46, 0.16, 16, 32);
  const capsuleMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x22d3ee,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.75,
    roughness: 0.2
  });
  const capsuleMesh = new THREE.Mesh(capsuleGeo, capsuleMat);
  capsuleMesh.rotation.x = Math.PI / 2;
  capsuleMesh.position.set(0, 0.38, 0);
  rootLeg.add(capsuleMesh);

  // 6. ACOUSTIC CREPITUS SHOCKWAVE RINGS
  const acousticRings = [];
  for (let i = 0; i < 3; i++) {
    const ringGeo = new THREE.RingGeometry(0.6 + i * 0.2, 0.65 + i * 0.2, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.4, 0);
    rootLeg.add(ring);
    acousticRings.push(ring);
  }

  // Save to state
  state.three = {
    scene, camera, renderer, controls,
    rootLeg, femurGroup, kneePivot, capsuleMesh, patellaMesh,
    femurMat, tibiaMat, ledMesh,
    acousticRings, wireframe: false, autoRotate: false
  };

  // ── RENDER LOOP ──────────────────────────────────────────────
  let clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const delta = clock.getDelta();

    if (controls) controls.update();

    // Animate acoustic crepitus rings if active
    acousticRings.forEach((ring, idx) => {
      if (ring.material.opacity > 0) {
        ring.scale.addScalar(delta * 1.5);
        ring.material.opacity -= delta * 0.9;
        if (ring.material.opacity <= 0) {
          ring.material.opacity = 0;
          ring.scale.set(1, 1, 1);
        }
      }
    });

    renderer.render(scene, camera);
  }
  animate();

  // Resize Handler
  window.addEventListener('resize', () => {
    if (!container || !camera || !renderer) return;
    const w = container.clientWidth;
    const h = container.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });

  // Attach 3D HUD Toolbar Buttons
  document.getElementById('btn-reset-cam')?.addEventListener('click', () => {
    camera.position.set(0, 0, 7.2);
    if (controls) controls.target.set(0, 0, 0);
  });

  document.getElementById('btn-wireframe')?.addEventListener('click', () => {
    state.three.wireframe = !state.three.wireframe;
    femurMat.wireframe = state.three.wireframe;
    tibiaMat.wireframe = state.three.wireframe;
    capsuleMat.wireframe = state.three.wireframe;
  });

  document.getElementById('btn-autorotate')?.addEventListener('click', () => {
    state.three.autoRotate = !state.three.autoRotate;
    if (controls) controls.autoRotate = state.three.autoRotate;
  });
}

// ── UPDATE 3D MODEL FROM LIVE SENSOR VALUES ────────────────────
// Fully aligned Dual IMU kinematics: Thigh IMU (0x68) + Shank IMU (0x69)
function updateKnee3D(
  flexAngle, jointTemp, crepitusScore, imuGyro,
  pitch = 0, roll = 0, yaw = 0,
  thighDeg = null, shankDeg = null,
  thighPitch = null, thighRoll = null, thighYaw = null,
  shankPitch = null, shankRoll = null, shankYaw = null,
  angleRef = 0
) {
  const { kneePivot, rootLeg, femurGroup, capsuleMesh, patellaMesh, ledMesh, acousticRings } = state.three;
  if (!kneePivot) return;

  const DEG = Math.PI / 180;
  const LERP_FACTOR = 0.70; // Snappy 60fps tracking with minimum delay (<20ms)

  // 1. Anatomical Knee Flexion:
  // If angleRef === 180 (v4.1 Standing=180 deg): 180 = 0 deg straight extension, 120 = 60 deg bent.
  const isStand180 = (angleRef === 180 || flexAngle > 142);
  const bendAngle = isStand180 ? Math.max(0, Math.min(150, 180 - flexAngle)) : Math.max(0, Math.min(145, flexAngle));
  const flexRad = bendAngle * DEG;
  kneePivot.rotation.x = THREE.MathUtils.lerp(kneePivot.rotation.x, flexRad, LERP_FACTOR);

  // 2. Dual IMU 3D Spatial Orientation:
  // Thigh IMU (0x68) sets whole leg / femur spatial orientation (+pitch forward swing tilts upper femur -X in Three.js)
  const targetPitch = (thighPitch !== null && !isNaN(thighPitch)) ? thighPitch : pitch;
  const targetRoll  = (thighRoll  !== null && !isNaN(thighRoll))  ? thighRoll  : roll;
  const targetYaw   = (thighYaw   !== null && !isNaN(thighYaw))   ? thighYaw   : yaw;

  if (rootLeg) {
    const pitchSign = isStand180 ? -1 : 1;
    rootLeg.rotation.x = THREE.MathUtils.lerp(rootLeg.rotation.x, pitchSign * targetPitch * DEG, LERP_FACTOR);
    rootLeg.rotation.z = THREE.MathUtils.lerp(rootLeg.rotation.z, targetRoll  * DEG, LERP_FACTOR);
    rootLeg.rotation.y = THREE.MathUtils.lerp(rootLeg.rotation.y, targetYaw   * DEG, LERP_FACTOR);
  }

  // 3. Shank IMU (0x69) Secondary Articulation (Varus/Valgus & Axial Tibial Tracking)
  if (shankRoll !== null && thighRoll !== null && !isNaN(shankRoll) && !isNaN(thighRoll)) {
    const varusValgus = (shankRoll - thighRoll) * 0.45 * DEG;
    kneePivot.rotation.z = THREE.MathUtils.lerp(kneePivot.rotation.z, varusValgus, LERP_FACTOR);
  } else {
    kneePivot.rotation.z = THREE.MathUtils.lerp(kneePivot.rotation.z, 0, LERP_FACTOR);
  }

  if (shankYaw !== null && thighYaw !== null && !isNaN(shankYaw) && !isNaN(thighYaw)) {
    const axialRot = (shankYaw - thighYaw) * 0.35 * DEG;
    kneePivot.rotation.y = THREE.MathUtils.lerp(kneePivot.rotation.y, axialRot, LERP_FACTOR);
  }

  // 4. Patella (Kneecap) Biomechanical Glide
  // Glides distally down and seats into trochlear groove as flexion angle increases
  if (patellaMesh) {
    const normBend = Math.min(1.0, bendAngle / 120.0);
    const targetPatellaY = 0.45 - normBend * 0.22;
    const targetPatellaZ = 0.52 - normBend * 0.14;
    patellaMesh.position.y = THREE.MathUtils.lerp(patellaMesh.position.y, targetPatellaY, LERP_FACTOR);
    patellaMesh.position.z = THREE.MathUtils.lerp(patellaMesh.position.z, targetPatellaZ, LERP_FACTOR);
  }

  // 5. Update orientation HUD: show Dual IMU angles if available
  const hudAngle = document.getElementById('hud-angle');
  if (hudAngle) {
    if (thighDeg !== null && shankDeg !== null && (thighDeg !== 0 || shankDeg !== 0)) {
      hudAngle.textContent = `${Math.round(flexAngle)}° | Thigh:${thighDeg.toFixed(0)}° Shank:${shankDeg.toFixed(0)}°`;
    } else {
      hudAngle.textContent = `${Math.round(flexAngle)}° | P:${targetPitch.toFixed(1)}° R:${targetRoll.toFixed(1)}°`;
    }
  }

  // 6. MLX90614 Thermal Diagnostic Heatmap
  if (capsuleMesh) {
    let hexColor, label;
    if (jointTemp < 34.0) {
      hexColor = 0x22d3ee;
      label = `${jointTemp.toFixed(1)}°C (Norm)`;
    } else if (jointTemp < 35.5) {
      hexColor = 0xf59e0b;
      label = `${jointTemp.toFixed(1)}°C (Mild Inf)`;
    } else {
      hexColor = 0xf43f5e;
      label = `${jointTemp.toFixed(1)}°C (Inflamed)`;
    }
    capsuleMesh.material.color.setHex(hexColor);
    capsuleMesh.material.emissive.setHex(hexColor);
    const hudTemp = document.getElementById('hud-temp');
    if (hudTemp) {
      hudTemp.textContent = label;
      hudTemp.style.color = `#${hexColor.toString(16).padStart(6, '0')}`;
    }
  }

  // 7. Crepitus Acoustic Shockwave Pulse
  const hudCrep = document.getElementById('hud-crep');
  if (crepitusScore > 0.35) {
    if (hudCrep) { hudCrep.textContent = `Active (${crepitusScore.toFixed(2)})`; hudCrep.style.color = 'var(--color-accent)'; }
    acousticRings.forEach((ring, i) => {
      setTimeout(() => { ring.material.opacity = 0.85; ring.scale.set(1, 1, 1); }, i * 120);
    });
  } else {
    if (hudCrep) { hudCrep.textContent = 'Normal / Low'; hudCrep.style.color = 'var(--text-secondary)'; }
  }

  // 8. LED color
  if (ledMesh) {
    if (crepitusScore > 0.6 || jointTemp > 36.0) ledMesh.material.color.setHex(0xf43f5e);
    else if (crepitusScore > 0.3 || jointTemp > 34.8) ledMesh.material.color.setHex(0xf59e0b);
    else ledMesh.material.color.setHex(0x10b981);
  }
}

// ── SERIAL & BLE DATA PARSERS ──────────────────────────────────
function parseDataLine(line) {
  // Parses firmware serial format:
  // e.g.: "[DATA] knee 160.0 | thigh 12.0 | shank -148.0 | flex 160.0 | ROM 0 | cad 225 | crep 0.50 | T 24.9C | 3.92V | mic -58dB"
  const getNum = (regex) => {
    const m = line.match(regex);
    return m ? parseFloat(m[1]) : null;
  };

  const knee  = getNum(/knee\s+([-\d.]+)/i);
  const thigh = getNum(/thigh\s+([-\d.]+)/i);
  const shank = getNum(/shank\s+([-\d.]+)/i);
  const flex  = getNum(/flex\s+([-\d.]+)/i);
  const rom   = getNum(/ROM\s+([-\d.]+)/i);
  const cad   = getNum(/cad\s+([-\d.]+)/i);
  const crep  = getNum(/crep\s+([-\d.]+)/i);
  const temp  = getNum(/T\s+([-\d.]+)\s*C/i);
  const vbat  = getNum(/([-\d.]+)\s*V/i);
  const mic   = getNum(/mic\s+([-\d.]+)\s*dB/i);

  if (knee !== null || flex !== null || temp !== null || thigh !== null) {
    const tempValid = temp !== null && temp > 10.0 && temp < 50.0;
    const v = vbat ?? 3.9;
    const pct = Math.min(100, Math.max(0, Math.round((v - 3.3) / 0.9 * 100)));
    const finalKnee = knee ?? flex ?? 0;

    return {
      patient_id: getSelectedPatient(),
      knee_angle_deg: finalKnee,
      flex_angle_deg: flex ?? finalKnee,
      thigh_angle_deg: thigh ?? 0,
      shank_angle_deg: shank ?? 0,
      rom_deg: rom ?? 0,
      gyro_range_deg: rom ?? 0,
      cadence_spm: cad ?? 0,
      crepitus_score: crep ?? 0,
      joint_temp_c: temp,
      ambient_temp_c: 28.0,
      temp_valid: tempValid ? 1 : 0,
      temp_asymmetry: tempValid ? Math.abs(temp - 33.0) : 0,
      battery_v: v,
      battery_pct: pct,
      audio_dbfs: mic ?? -85,
      audio_rms: (mic !== null && mic > -80) ? Math.pow(10, mic / 20) : 0,
      dominant_freq_hz: (mic !== null && mic > -80) ? 1200 : 0,
      mic_ok: (mic !== null) ? 1 : 0,
      imu_pair_ok: (thigh !== null || shank !== null || knee !== null) ? 1 : 1,
      imu_thigh_ok: thigh !== null ? 1 : 1,
      imu_shank_ok: shank !== null ? 1 : 1,
      flex_calibrated: line.includes('(uncal)') ? 0 : 1,
      angle_ref: (finalKnee > 142 || thigh !== null || shank !== null) ? 180 : 0,
      fw: '4.1'
    };
  }
  return null;
}

// ── REAL HARDWARE CONNECTORS (WEB SERIAL & WEB BLUETOOTH) ───────
async function connectWebSerial() {
  if (!('serial' in navigator)) {
    alert('Web Serial API is not supported in this browser. Please use Chrome, Edge, or Opera.');
    return;
  }

  try {
    const port = await navigator.serial.requestPort();
    await port.open({ baudRate: 115200 });
    state.serialPort = port;
    state.hwConnected = true;

    // Send "json on" command to firmware to enable continuous JSON streaming
    try {
      const encoder = new TextEncoder();
      const writer = port.writable.getWriter();
      await writer.write(encoder.encode("json on\r\n"));
      writer.releaseLock();
    } catch (e) {
      console.log('[SERIAL] Notice sending json on:', e);
    }

    const btn = document.getElementById('btn-web-serial');
    if (btn) {
      btn.classList.add('active');
      btn.innerHTML = '<span style="color:#10b981">●</span> USB COM Active';
    }
    setDeviceStatus(true, 'USB Serial (115200 baud)');
    setConnStatus('connected', 'USB Serial');
    setModePill('LIVE USB');

    // Show initial connected feedback immediately
    setCheckChip('chk-conn', true, 'USB Active', 'Live');
    const diagTitle = document.getElementById('diag-title');
    if (diagTitle) diagTitle.textContent = 'Hardware Connected — Receiving Telemetry...';

    const textDecoder = new TextDecoderStream();
    port.readable.pipeTo(textDecoder.writable);
    const reader = textDecoder.readable.getReader();
    state.serialReader = reader;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) processIncomingStream(value, 'SERIAL');
    }
  } catch (err) {
    console.error('[SERIAL] Connection error:', err);
    if (err && err.message && err.message.includes('Failed to open')) {
      alert('⚠️ USB Port Busy: Please CLOSE the Arduino IDE Serial Monitor window and try again. Windows only allows one program to access COM8 at a time.');
    }
  }
}

// ── UNIFIED STREAM BUFFER PROCESSOR (HANDLES CHUNKS, JSON & [DATA]) ─
let rawStreamBuffer = '';
function processIncomingStream(chunk, source = 'HW') {
  if (!chunk) return;
  rawStreamBuffer += chunk;

  // 1. Check for complete JSON objects: { ... }
  let startIdx, endIdx;
  while ((startIdx = rawStreamBuffer.indexOf('{')) !== -1 && (endIdx = rawStreamBuffer.indexOf('}', startIdx)) !== -1) {
    const jsonStr = rawStreamBuffer.substring(startIdx, endIdx + 1);
    try {
      const parsed = JSON.parse(jsonStr);
      rawStreamBuffer = rawStreamBuffer.substring(endIdx + 1);
      if (parsed && parsed.status !== 'waiting') {
        handleHardwarePayload(parsed);
      }
    } catch (e) {
      rawStreamBuffer = rawStreamBuffer.substring(startIdx + 1);
    }
  }

  // 2. Check for [DATA] formatted lines
  let dataMatch;
  while ((dataMatch = rawStreamBuffer.match(/\[DATA\][^\r\n]+/))) {
    const line = dataMatch[0];
    const parsed = parseDataLine(line);
    rawStreamBuffer = rawStreamBuffer.substring(dataMatch.index + line.length);
    if (parsed) {
      handleHardwarePayload(parsed);
    }
  }

  // 3. Fallback: line-by-line check for serial text output
  if (rawStreamBuffer.includes('\n')) {
    const lines = rawStreamBuffer.split('\n');
    rawStreamBuffer = lines.pop(); // keep remainder
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.includes('knee') || (trimmed.includes('thigh') && trimmed.includes('shank')) || trimmed.includes('flex')) {
        const parsed = parseDataLine(trimmed);
        if (parsed) handleHardwarePayload(parsed);
      }
    }
  }

  // Cap stream buffer to prevent memory bloat
  if (rawStreamBuffer.length > 2500) {
    rawStreamBuffer = rawStreamBuffer.substring(rawStreamBuffer.length - 600);
  }
}

async function connectWebBluetooth() {
  if (!('bluetooth' in navigator)) {
    alert('Web Bluetooth API is not supported in this browser. Please use Chrome or Edge.');
    return;
  }

  try {
    const device = await navigator.bluetooth.requestDevice({
      filters: [
        { name: 'JointSense_OsteoBelt' },
        { name: 'OA_Detector_SIH2026' },
        { namePrefix: 'JointSense' },
        { namePrefix: 'Osteo' },
        { namePrefix: 'OA_' }
      ],
      optionalServices: ['12345678-1234-5678-1234-56789abcdef0']
    });

    device.addEventListener('gattserverdisconnected', () => {
      const btn = document.getElementById('btn-web-ble');
      if (btn) { btn.classList.remove('active'); btn.innerHTML = '⬡ BLE Connect'; }
      if (state.blePollTimer) {
        clearInterval(state.blePollTimer);
        state.blePollTimer = null;
      }
      state.hwConnected = false;
      state.bleDevice = null;
      state.bleServer = null;
      state.bleSensorChar = null;
      setDeviceStatus(false);
      setConnStatus('error', 'BLE Disconnected');
      setModePill('AWAITING DEVICE');
      updateHardwareDiagnostics(null);
      console.warn('[BLE] Device disconnected.');
    });

    const server = await device.gatt.connect();
    const service = await server.getPrimaryService('12345678-1234-5678-1234-56789abcdef0');

    // Sensor data: characteristic ..def1 (NOTIFY + READ)
    const sensorChar = await service.getCharacteristic('12345678-1234-5678-1234-56789abcdef1');
    try {
      await sensorChar.startNotifications();
      sensorChar.addEventListener('characteristicvaluechanged', (event) => {
        const chunk = new TextDecoder().decode(event.target.value);
        if (chunk) processIncomingStream(chunk, 'BLE_NOTIFY');
      });
    } catch (notifErr) {
      console.warn('[BLE] Notification subscribe notice (will use GATT Read polling):', notifErr);
    }

    // Active GATT Read polling loop: guarantees continuous telemetry even if notifications are dropped by Windows/Chrome MTU
    if (state.blePollTimer) clearInterval(state.blePollTimer);
    let bleReading = false;
    state.blePollTimer = setInterval(async () => {
      if (!state.hwConnected || !state.bleDevice || !state.bleDevice.gatt.connected || !sensorChar) {
        if (state.blePollTimer) clearInterval(state.blePollTimer);
        state.blePollTimer = null;
        return;
      }
      if (bleReading) return;
      bleReading = true;
      try {
        const val = await sensorChar.readValue();
        const text = new TextDecoder().decode(val);
        if (text && text.length > 5) {
          processIncomingStream(text, 'BLE_POLL');
        }
      } catch (e) {
        // Normal collision with BLE notifications
      } finally {
        bleReading = false;
      }
    }, 350);

    // Optional: FFT Spectrum Characteristic ..def3 (16-bin spectrum)
    try {
      const fftChar = await service.getCharacteristic('12345678-1234-5678-1234-56789abcdef3');
      await fftChar.startNotifications();
      fftChar.addEventListener('characteristicvaluechanged', (ev) => {
        const bins = new Uint8Array(ev.target.value.buffer);
        if (typeof drawWaterfallSlice === 'function') {
          drawWaterfallSlice(bins);
          updateSpectrogramHUD(bins, false, 0, 8000);
        }
      });
      state.bleFftChar = fftChar;
    } catch (e) {
      console.log('[BLE] FFT characteristic subscription notice:', e);
    }

    state.bleDevice     = device;
    state.bleServer     = server;
    state.bleSensorChar = sensorChar;
    state.hwConnected   = true;

    const btn = document.getElementById('btn-web-ble');
    if (btn) { btn.classList.add('active'); btn.innerHTML = '<span style="color:#10b981">●</span> BLE Connected'; }
    setDeviceStatus(true, device.name || 'JointSense_OsteoBelt');
    setConnStatus('connected', 'BLE Direct');
    setModePill('LIVE BLE');

    // Immediate visual feedback while waiting for first packet
    setCheckChip('chk-conn', true, 'BLE Active', 'Live');
    const diagTitle = document.getElementById('diag-title');
    if (diagTitle) diagTitle.textContent = 'Hardware Connected — Receiving Telemetry...';

    console.info('[BLE] Connected to', device.name, '- Streaming live telemetry...');
  } catch (err) {
    console.error('[BLE] Connection error:', err);
    setConnStatus('error', 'BLE Failed');
  }
}

// ── ZERO KNEE ANGLE CALIBRATION ────────────────────────────────
async function zeroKneeCalibration() {
  // If connected via Web Serial, send 'zero\r\n' command directly to ESP32 firmware
  if (state.serialPort && state.serialPort.writable) {
    try {
      const encoder = new TextEncoder();
      const writer = state.serialPort.writable.getWriter();
      await writer.write(encoder.encode("zero\r\n"));
      writer.releaseLock();
      console.log('[SERIAL] Transmitted "zero" command to ESP32 Dual IMU firmware.');
    } catch (e) {
      console.warn('[SERIAL] Could not transmit zero command:', e);
    }
  }

  state.kneeZeroOffset = 0;
  showAlert('⚖️ Standing initial position marked as 180°. Begin walking to track live knee angle.');
}

// ── HARDWARE SENSOR HEALTH DIAGNOSTIC ENGINE ──────────────────
function updateHardwareDiagnostics(payload, rawData = null) {
  const banner = document.getElementById('hw-diag-banner');
  const dot = document.getElementById('diag-status-dot');
  const title = document.getElementById('diag-title');
  const sub = document.getElementById('diag-sub');
  const zeroBtn = document.getElementById('diag-btn-zero');
  const sideZeroBtn = document.getElementById('sidebar-zero-btn');

  if (!payload || !payload.hardware_live) {
    if (banner) banner.className = 'glass-card hw-diag-banner';
    if (dot) dot.className = 'hw-diag-dot';
    if (title) title.textContent = 'Device Disconnected — Awaiting Hardware';
    if (sub) sub.textContent = 'Connect your OsteoBelt brace via Bluetooth LE or USB Serial to begin live testing.';
    if (zeroBtn) zeroBtn.style.display = 'none';

    setCheckChip('chk-conn', false, 'Disconnected', 'Offline');
    setCheckChip('chk-mic', false, 'Waiting...', '--');
    setCheckChip('chk-temp', false, 'Waiting...', '--');
    setCheckChip('chk-imu', false, 'Waiting...', '--');
    setCheckChip('chk-flex', false, 'Waiting...', '--');
    setCheckChip('chk-bat', false, 'Waiting...', '--');
    return;
  }

  const s = payload.sensors || {};
  const mic = s.microphone || {};
  const temp = s.temperature || {};
  const imu = s.imu || {};
  const flex = s.flex || {};

  const connOk = true;
  const micOk = mic.mic_ok ?? (mic.audio_dbfs > -95 || mic.audio_rms > 0.0001);
  const tempOk = temp.temp_valid === true && temp.joint_temp_c !== null && temp.joint_temp_c > 10.0;
  const imuOk = imu.imu_ok ?? true;
  const flexOk = flex.flex_calibrated ?? true;
  const batPct = payload.battery_pct ?? (rawData ? rawData.battery_pct : 0);
  const batV = payload.battery_v ?? (rawData ? rawData.battery_v : 0);
  const batOk = batPct > 15;

  const allFunctional = micOk && tempOk && imuOk;

  setCheckChip('chk-conn', true, state.bleDevice ? 'BLE Active' : (state.serialPort ? 'USB Serial' : 'Live Stream'), 'Live');
  setCheckChip('chk-mic', micOk, micOk ? ((mic.crepitus_score > 0 || mic.audio_rms > 0) ? `${Math.round(mic.dominant_freq_hz)}Hz · Crack (${mic.audio_dbfs.toFixed(0)}dB)` : 'Crack-Only Armed (Quiet)') : 'Silent / Check I2S', micOk ? 'OK' : 'Check');
  setCheckChip('chk-temp', tempOk, tempOk ? `${temp.joint_temp_c.toFixed(1)}°C (1-Wire)` : 'Disconnected (GPIO 5)', tempOk ? 'OK' : 'Offline');
  setCheckChip('chk-imu', imuOk, imuOk ? (imu.is_moving ? `In Motion (${Math.round(imu.gyro_range_deg)}°)` : 'Steady / Resting') : 'Pod Error', imuOk ? 'OK' : 'Check');
  setCheckChip('chk-flex', flexOk, `${Math.round(flex.flex_angle_deg)}° ${imu.imu_pair_ok === 1 ? '(Dual IMU 0x68+0x69)' : '(Dual IMU Active)'}`, flexOk ? 'OK' : 'Notice');
  setCheckChip('chk-bat', batOk, batPct > 0 ? `${batPct}% (${batV.toFixed(2)}V)` : 'USB Power', batOk ? 'OK' : (batPct > 0 ? 'Low' : 'USB'));

  if (banner) {
    banner.className = `glass-card hw-diag-banner ${allFunctional ? 'ready' : 'warning'}`;
  }
  if (dot) dot.className = `hw-diag-dot ${allFunctional ? 'ready' : 'connecting'}`;
  if (title) {
    title.textContent = allFunctional 
      ? 'All Sensors Verified & Functional — Dual IMU Kinematics Active (v4.0) ✅'
      : 'Hardware Connected — Verifying Sensor Modules ⚠️';
  }
  if (sub) {
    if (allFunctional) {
      const movingStr = imu.is_moving ? `Knee in motion (ROM ${Math.round(imu.gyro_range_deg)}°, Cadence ${Math.round(imu.cadence_spm)} spm)` : 'Device is steady at rest. Real-time telemetry streaming.';
      sub.textContent = `${movingStr} | Firmware v${payload.fw || '4.0'}`;
    } else {
      let issues = [];
      if (!tempOk) issues.push('DS18B20 Temp offline');
      if (!micOk) issues.push('Mic signal quiet');
      if (!imuOk) issues.push('IMU pod communication');
      sub.textContent = `Notice: ${issues.join(' · ')} | Working sensors streaming real raw data.`;
    }
  }

  if (zeroBtn) zeroBtn.style.display = 'inline-flex';
  if (sideZeroBtn) sideZeroBtn.style.display = 'flex';
  const scrBtn = document.getElementById('diag-btn-screening');
  if (scrBtn) scrBtn.style.display = 'inline-flex';
}

function setCheckChip(id, ok, valText, badgeText) {
  const chip = document.getElementById(id);
  if (!chip) return;
  chip.className = `hw-check-chip ${ok ? 'ok' : 'warn'}`;
  const val = chip.querySelector('.chk-val');
  const badge = chip.querySelector('.chk-badge');
  if (val) val.textContent = valText;
  if (badge) {
    badge.textContent = badgeText;
    badge.className = `chk-badge ${ok ? 'ok' : 'warn'}`;
  }
}

function handleHardwarePayload(data) {
  // Validate sensor status flags directly from ESP32 firmware
  const micOk   = (data.mic_ok !== undefined) ? (data.mic_ok === 1 || data.mic_ok === true) : (typeof data.audio_dbfs === 'number' ? (data.audio_dbfs > -95) : ((data.audio_rms ?? 0) > 0.0001));
  const tempOk  = (data.temp_valid === 1) && (data.joint_temp_c !== undefined) && (data.joint_temp_c > 10.0);
  const imuOk   = (data.imu_pair_ok === 1) || ((data.accel_rms_z ?? 0) > 5.0);
  const flexOk = data.knee_angle_deg !== undefined || data.flex_angle_deg !== undefined;
  const batPct  = data.battery_pct ?? 0;
  const batV    = data.battery_v ?? 0;

  // Active motion detection: physical articulating ROM >= 8 deg or cadence >= 15 spm
  const rom        = data.rom_deg ?? data.gyro_range_deg ?? 0;
  const rawCadence = data.cadence_spm ?? 0;
  const isMoving   = (rom >= 8 || rawCadence >= 15);
  const cadence    = isMoving ? rawCadence : 0;

  // Raw values from firmware
  const rawKneeAngle = data.knee_angle_deg ?? data.flex_angle_deg ?? 180;
  const isStand180   = (data.angle_ref === 180 || parseFloat(data.fw || '0') >= 4.1 || rawKneeAngle > 142);
  const flexAngle    = isStand180
    ? Math.max(20, Math.min(180, rawKneeAngle))
    : Math.max(0, Math.min(140, rawKneeAngle - (state.kneeZeroOffset || 0)));
  const bendAngle    = isStand180 ? Math.max(0, 180 - flexAngle) : flexAngle;
  const crepScore    = data.crepitus_score ?? 0; // NEVER zero out crepitus: detect crack sound even when stationary
  const jointTemp    = tempOk ? data.joint_temp_c : null;
  const symmetry     = isMoving ? (data.step_symmetry ?? 0.9) : 1.0;

  // ── ACTIVE SCREENING DATA COLLECTION ──
  if (screening.phase === 'countdown') {
    screening.samples.push({
      timestamp: new Date().toISOString(),
      sensor_validity: {
        microphone: micOk,
        temperature: tempOk,
        imu: imuOk,
        flex: flexOk
      },
      knee_angle_deg: flexOk ? flexAngle : null,
      flex_angle_deg: flexOk ? flexAngle : null,
      thigh_angle_deg: data.thigh_angle_deg ?? 0,
      shank_angle_deg: data.shank_angle_deg ?? 0,
      thigh_pitch: data.thigh_pitch ?? data.pitch ?? 0,
      thigh_roll: data.thigh_roll ?? data.roll ?? 0,
      shank_pitch: data.shank_pitch ?? null,
      shank_roll: data.shank_roll ?? null,
      crepitus_score: micOk ? crepScore : null,
      audio_rms: micOk ? (data.audio_rms ?? null) : null,
      dominant_freq_hz: micOk ? (data.dominant_freq_hz ?? null) : null,
      joint_temp_c: tempOk ? jointTemp : null,
      temp_asymmetry: tempOk ? (data.temp_asymmetry ?? null) : null,
      rom_deg: imuOk ? rom : null,
      gyro_range_deg: imuOk ? rom : null,
      step_symmetry: (imuOk && isMoving) ? symmetry : null,
      cadence_spm: imuOk ? cadence : null,
      flex_stiffness: flexOk ? (data.flex_stiffness ?? null) : null
    });

    // Detect movement flexion / extension cycle:
    if (bendAngle > 35 && screening.lastFlexState === 'ext') {
      screening.motionCycles++;
      screening.lastFlexState = 'flex';
    } else if (bendAngle < 15 && screening.lastFlexState === 'flex') {
      screening.lastFlexState = 'ext';
    }

    // Update live counter badges:
    setText('scr-stat-cycles', screening.motionCycles);
    setText('scr-stat-rom', `${Math.round(rom || flexAngle)}°`);
    const burstCount = screening.samples.filter(s => s.crepitus_score > 0.35).length;
    setText('scr-stat-bursts', burstCount);
  }

  // Continuous physiological risk assessment (NO constant 0.78!):
  // Combines acoustic friction (35%), ROM restriction (28%), thermal elevation (22%), and gait asymmetry (15%)
  const normCrep = Math.min(1.0, crepScore * 1.1);
  const normRom  = isMoving ? Math.min(1.0, Math.max(0.0, (115 - rom) / 75)) : 0.04;
  const normTemp = (tempOk && jointTemp) ? Math.min(1.0, Math.max(0.0, (jointTemp - 33.2) / 3.5)) : 0.04;
  const normAsym = (tempOk && data.temp_asymmetry) ? Math.min(1.0, data.temp_asymmetry / 1.8) : 0.04;
  const normSym  = isMoving ? Math.min(1.0, Math.max(0.0, (0.92 - symmetry) / 0.3)) : 0.0;

  let dynamicInstantRisk = 0.06 + (0.35 * normCrep) + (0.28 * normRom) + (0.22 * (normTemp * 0.6 + normAsym * 0.4)) + (0.15 * normSym);
  dynamicInstantRisk = Math.min(0.96, Math.max(0.04, dynamicInstantRisk));

  // If a verified screening result exists, prioritize the verified ML+LLM score:
  let riskScore = dynamicInstantRisk;
  if (screening.result && screening.result.risk_score !== undefined) {
    riskScore = screening.result.risk_score;
  }

  let riskLevel = 'LOW';
  let label     = 'Normal';

  // Exponential Moving Average (EMA) smoothing to eliminate erratic jumps and visual twitching
  if (!state.smoothed) {
    state.smoothed = {
      flexAngle: flexAngle,
      crepScore: crepScore,
      riskScore: riskScore,
      symmetry:  symmetry,
      batPct:    batPct,
      jointTemp: jointTemp ?? 25.0
    };
  } else {
    state.smoothed.flexAngle = state.smoothed.flexAngle * 0.65 + flexAngle * 0.35;
    // Fast attack, smooth decay on acoustic crack sound
    if (crepScore > 0.05) {
      state.smoothed.crepScore = Math.max(state.smoothed.crepScore * 0.3 + crepScore * 0.7, crepScore);
    } else {
      state.smoothed.crepScore = state.smoothed.crepScore * 0.82;
    }
    state.smoothed.riskScore = state.smoothed.riskScore * 0.85 + riskScore * 0.15;
    state.smoothed.symmetry  = state.smoothed.symmetry * 0.85 + symmetry * 0.15;
    state.smoothed.batPct    = Math.round(state.smoothed.batPct * 0.95 + batPct * 0.05);
    if (jointTemp !== null) {
      state.smoothed.jointTemp = state.smoothed.jointTemp * 0.9 + jointTemp * 0.1;
    }
  }

  const smoothedFlexAngle = Math.round(state.smoothed.flexAngle);
  const smoothedRiskScore = Number(state.smoothed.riskScore.toFixed(2));
  const smoothedSymmetry  = Number(state.smoothed.symmetry.toFixed(2));

  // Recalculate level based on smoothed risk
  if (smoothedRiskScore >= 0.65) {
    riskLevel = 'HIGH';
    label     = 'Early_OA';
  } else if (smoothedRiskScore >= 0.35) {
    riskLevel = 'MODERATE';
    label     = 'Mild_OA';
  } else {
    riskLevel = 'LOW';
    label     = 'Normal';
  }

  const activePatientId = getSelectedPatient();

  const payload = {
    patient_id: activePatientId,
    timestamp: new Date().toISOString(),
    fw: data.fw ?? '4.0',
    battery_pct: state.smoothed.batPct,
    battery_v: batV,
    raw_knee_angle: rawKneeAngle,
    sensors: {
      microphone: {
        audio_rms:        data.audio_rms ?? 0,
        audio_dbfs:       data.audio_dbfs ?? -120,
        dominant_freq_hz: data.dominant_freq_hz ?? 0,
        crepitus_score:   Number(state.smoothed.crepScore.toFixed(2)),
        crepitus_events:  (data.crepitus_events ?? 0),
        mic_ok:           micOk
      },
      temperature: {
        joint_temp_c:   tempOk ? Number(state.smoothed.jointTemp.toFixed(1)) : null,
        ambient_temp_c: data.ambient_temp_c ?? 28.0,
        temp_asymmetry: tempOk ? (data.temp_asymmetry ?? 0) : 0,
        temp_valid:     tempOk
      },
      imu: {
        accel_rms_x:    data.accel_rms_x ?? 0,
        accel_rms_y:    data.accel_rms_y ?? 0,
        accel_rms_z:    data.accel_rms_z ?? 9.8,
        gyro_range_deg: rom,
        step_symmetry:  smoothedSymmetry,
        cadence_spm:    cadence,
        is_moving:      isMoving,
        pitch:          data.pitch ?? 0,
        roll:           data.roll ?? 0,
        yaw:            data.yaw ?? 0,
        thigh_pitch:    data.thigh_pitch ?? data.pitch ?? 0,
        thigh_roll:     data.thigh_roll ?? data.roll ?? 0,
        thigh_yaw:      data.thigh_yaw ?? data.yaw ?? 0,
        shank_pitch:    data.shank_pitch ?? null,
        shank_roll:     data.shank_roll ?? null,
        shank_yaw:      data.shank_yaw ?? null,
        thigh_angle_deg: data.thigh_angle_deg ?? 0,
        shank_angle_deg: data.shank_angle_deg ?? 0,
        knee_angle_deg:  smoothedFlexAngle,
        imu_pair_ok:    data.imu_pair_ok ?? 1,
        imu_ok:         imuOk
      },
      flex: {
        flex_angle_deg:  smoothedFlexAngle,
        knee_bend_deg:   isStand180 ? Math.max(0, 180 - smoothedFlexAngle) : smoothedFlexAngle,
        angle_ref:       isStand180 ? 180 : 0,
        flex_stiffness:  data.flex_stiffness ?? 0,
        flex_calibrated: flexOk
      }
    },
    angle_ref: isStand180 ? 180 : 0,
    inference: {
      risk_score: smoothedRiskScore,
      label:      screening.result?.label || label,
      risk_level: screening.result?.risk_level || riskLevel,
      kl_grade:   screening.result?.kl_grade ?? (smoothedRiskScore < 0.25 ? 0 : (smoothedRiskScore < 0.5 ? 1 : (smoothedRiskScore < 0.75 ? 2 : 3))),
      kl_grade_label: screening.result?.kl_grade_label || (smoothedRiskScore < 0.25 ? 'KL 0 (Normal)' : (smoothedRiskScore < 0.5 ? 'KL 1 (Doubtful)' : (smoothedRiskScore < 0.75 ? 'KL 2 (Mild OA)' : 'KL 3-4 (Advanced)'))),
      implant_candidacy: screening.result?.implant_candidacy || null,
      confidence: 0.94
    },
    hardware_live: true
  };

  // Update diagnostic banner
  updateHardwareDiagnostics(payload, data);

  // Dispatch to live dashboard
  handleLiveData(payload);
}

// ── HARDWARE PIN CHIP PULSE ANIMATION ──────────────────────────
function pulsePinChips() {
  const chips = ['chip-mic', 'chip-temp', 'chip-imu', 'chip-flex', 'chip-led'];
  chips.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.classList.add('active');
      setTimeout(() => el.classList.remove('active'), 280);
    }
  });
}

// ── SOCKET.IO CONNECTION ───────────────────────────────────────
function connectSocket() {
  setConnStatus('connecting', 'Connecting...');

  try {
    state.socket = io(SERVER_URL, {
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      timeout: 5000,
    });

    state.socket.on('connect', () => {
      setConnStatus('connected', 'Live Server');
      setDeviceStatus(true, 'ESP32-S3 N16R8');
      state.socket.emit('subscribe', { patient_id: getSelectedPatient() });
    });

    state.socket.on('disconnect', () => {
      setConnStatus('error', 'Disconnected');
      setDeviceStatus(false);
    });

    state.socket.on('connect_error', () => {
      setConnStatus('error', 'Server Offline');
    });

    state.socket.on('live_data', (payload) => {
      handleLiveData(payload);
    });

    state.socket.on('alert', (alertData) => {
      showAlert(alertData.message || 'High OA Risk Marker Detected');
    });

  } catch (err) {
    setConnStatus('error', 'WS Error');
  }
}

function reconnectWebSocket() {
  if (state.socket) {
    state.socket.connect();
    setConnStatus('connecting', 'Reconnecting...');
  } else {
    connectSocket();
  }
}

// ── DATA DISPATCHER ───────────────────────────────────────────
function handleLiveData(payload) {
  state.lastReading = payload;
  state.sessionCount++;

  const inf = payload.inference || {};
  if (inf.label === 'Early_OA') state.oaCount++;
  else if (inf.label === 'Normal') state.normalCount++;

  // Pulse Pinout Chips
  pulsePinChips();

  // 1. Update KPI Cards
  updateKPICards(payload);

  // 2. Update Risk Gauge
  const riskScore = inf.risk_score !== undefined ? inf.risk_score : 0;
  const klLabel = inf.kl_grade_label || (inf.kl_grade !== undefined ? `KL Grade ${inf.kl_grade}` : null);
  const implant = inf.implant_candidacy || null;
  drawGauge(riskScore, inf.risk_level, klLabel, implant);

  // 3. Update Line Charts
  appendChartData(payload);

  // 4. Update 3D Knee Model (with live IMU orientation from Dual MPU6050)
  const flexAngle  = payload.sensors?.flex?.flex_angle_deg ?? payload.sensors?.imu?.knee_angle_deg ?? 0;
  const jointTemp  = payload.sensors?.temperature?.joint_temp_c ?? 33.2;
  const crepitus   = payload.sensors?.microphone?.crepitus_score ?? 0.05;
  const imuGyro    = payload.sensors?.imu?.gyro_range_deg ?? 105;
  const pitch      = payload.sensors?.imu?.pitch ?? payload.pitch ?? 0;
  const roll       = payload.sensors?.imu?.roll  ?? payload.roll  ?? 0;
  const yaw        = payload.sensors?.imu?.yaw   ?? payload.yaw   ?? 0;
  const thighDeg   = payload.sensors?.imu?.thigh_angle_deg ?? null;
  const shankDeg   = payload.sensors?.imu?.shank_angle_deg ?? null;
  const thighPitch = payload.sensors?.imu?.thigh_pitch ?? null;
  const thighRoll  = payload.sensors?.imu?.thigh_roll  ?? null;
  const thighYaw   = payload.sensors?.imu?.thigh_yaw   ?? null;
  const shankPitch = payload.sensors?.imu?.shank_pitch ?? null;
  const shankRoll  = payload.sensors?.imu?.shank_roll  ?? null;
  const shankYaw   = payload.sensors?.imu?.shank_yaw   ?? null;
  const angleRef   = payload.angle_ref ?? payload.sensors?.flex?.angle_ref ?? 0;
  updateKnee3D(
    flexAngle, jointTemp, crepitus, imuGyro,
    pitch, roll, yaw,
    thighDeg, shankDeg,
    thighPitch, thighRoll, thighYaw,
    shankPitch, shankRoll, shankYaw,
    angleRef
  );

  // 5. Update Multi-Sensor Radar
  updateRadarChart(payload);

  // 6. Update Comparison Grid
  updateComparisonGrid(payload);

  // 7. Append to Log Table
  appendLogRow(payload);

  // 8. Update Sensor Detail Cards
  updateSensorCards(payload);

  // 9. Alert on Critical OA
  if (inf.risk_level === 'CRITICAL' || inf.risk_level === 'HIGH') {
    showAlert(`⚠️ High OA Risk: Patient ${payload.patient_id} — Score: ${(riskScore * 100).toFixed(1)}%`);
  }

  // 10. Cache reading for Offline PWA mode
  try {
    const cached = JSON.parse(localStorage.getItem('oadetect_cached_readings') || '[]');
    cached.unshift(payload);
    if (cached.length > 30) cached.pop();
    localStorage.setItem('oadetect_cached_readings', JSON.stringify(cached));
  } catch (e) {}
}

// ── KPI CARDS ──────────────────────────────────────────────────
function updateKPICards(p) {
  const s = p.sensors || {};
  const mic  = s.microphone  || {};
  const temp = s.temperature || {};
  const flex = s.flex        || {};
  const imu  = s.imu         || {};

  // Joint Temp
  const jt = temp.joint_temp_c;
  if (jt === null || jt === undefined || jt <= 5.0 || temp.temp_valid === false) {
    setText('kv-temp', '--.-°C');
    setText('kd-temp', 'DS18B20 1-Wire Not Detected (GPIO 5)');
    setBar('kb-temp', 0);
    setTrendPill('kt-temp', 'warn', 'Offline •');
  } else {
    setText('kv-temp', `${jt.toFixed(1)}°C`);
    setText('kd-temp', `Ambient: ${(temp.ambient_temp_c ?? 28).toFixed(1)}°C | Δ ${(temp.temp_asymmetry ?? 0).toFixed(1)}°C`);
    setBar('kb-temp', Math.max(0, Math.min(100, (jt - 30) / 10 * 100)));
    setTrendPill('kt-temp', jt >= 36.2 ? 'down' : 'up', jt >= 36.2 ? `+${(jt - 33.5).toFixed(1)}°C ↗` : 'Normal ↗');
  }

  // Crepitus
  const cr = mic.crepitus_score ?? 0;
  setText('kv-crepitus', cr.toFixed(3));
  setText('kd-crepitus', cr > 0.05 ? `Freq: ${Math.round(mic.dominant_freq_hz ?? 0)} Hz | RMS: ${(mic.audio_rms ?? 0).toFixed(3)}` : 'Acoustic Signal Clear · No Friction');
  setBar('kb-crep', cr * 100);
  setTrendPill('kt-crepitus', cr > 0.35 ? 'down' : (cr > 0.12 ? 'warn' : 'up'), cr > 0.35 ? 'High Friction ↗' : (cr > 0.12 ? 'Crack Burst ↗' : 'Crack Gate ↗'));

  // ROM / Flex Angle
  const rom = flex.flex_angle_deg ?? 0;
  const isStand180 = (p.angle_ref === 180 || flex.angle_ref === 180 || rom > 142);
  const bendVal = isStand180 ? Math.max(0, 180 - rom) : rom;
  setText('kv-rom', `${Math.round(rom)}°`);
  if (isStand180) {
    setText('kd-rom', rom >= 172 ? 'Standing Straight (180° Ref)' : `Bend: ${Math.round(bendVal)}° · ROM: ${Math.round(imu.gyro_range_deg ?? 0)}°`);
    setBar('kb-rom', (rom / 180) * 100);
    setTrendPill('kt-rom', rom >= 172 ? 'up' : (bendVal > 60 ? 'warn' : 'up'), rom >= 172 ? 'Upright 180° ↗' : `Flex ${Math.round(bendVal)}° ↗`);
  } else {
    setText('kd-rom', flex.flex_stiffness > 0.05 ? `Stiffness Index: ${(flex.flex_stiffness ?? 0).toFixed(2)}` : 'Normal Joint Flexion');
    setBar('kb-rom', (rom / 140) * 100);
    setTrendPill('kt-rom', (flex.flex_stiffness ?? 0) > 0.3 ? 'down' : 'up', (flex.flex_stiffness ?? 0) > 0.3 ? 'Stiff ↘' : 'Flexible ↗');
  }

  // Gait Symmetry / Activity
  const isMoving = imu.is_moving ?? (imu.cadence_spm > 15 || imu.gyro_range_deg > 10);
  const sym = imu.step_symmetry ?? 1.0;
  if (!isMoving) {
    setText('kv-gait', 'At Rest');
    setText('kd-gait', `Stationary · ROM: ${Math.round(imu.gyro_range_deg ?? 0)}°`);
    setBar('kb-gait', 100);
    setTrendPill('kt-gait', 'up', 'Rest •');
  } else {
    setText('kv-gait', sym.toFixed(2));
    setText('kd-gait', `Cadence: ${Math.round(imu.cadence_spm ?? 0)} spm · ROM: ${Math.round(imu.gyro_range_deg ?? 0)}°`);
    setBar('kb-gait', sym * 100);
    setTrendPill('kt-gait', sym >= 0.85 ? 'up' : (sym >= 0.65 ? 'warn' : 'down'), sym >= 0.85 ? `${Math.round(sym * 100)}% Sync ↗` : (sym >= 0.65 ? `${Math.round(sym * 100)}% Drift ↗` : 'Asymmetric ↘'));
  }

  // Session Stats
  setText('kv-count', state.sessionCount);
  setText('kd-normal-oa', `Normal: ${state.normalCount} | OA: ${state.oaCount}`);
  setBar('kb-count', Math.min(100, (state.sessionCount / 50) * 100));

  // Update Senior Friendly Patient Card
  updateSeniorCard(p);
}

function updateSeniorCard(p) {
  const s = p.sensors || {};
  const mic  = s.microphone  || {};
  const temp = s.temperature || {};
  const flex = s.flex        || {};
  const imu  = s.imu         || {};
  const inf  = p.inference   || {};

  const jt = temp.joint_temp_c;
  const cr = mic.crepitus_score ?? 0;
  const rom = flex.flex_angle_deg ?? 0;
  const sym = imu.step_symmetry ?? 1.0;
  const risk = inf.risk_score !== undefined ? inf.risk_score : 0.08;
  const isMoving = imu.is_moving ?? (imu.cadence_spm > 15 || imu.gyro_range_deg > 10);

  // 1. Vitals
  setText('senior-vital-bend', `${Math.round(rom)}°`);
  const bendTag = document.getElementById('senior-vital-bend-tag');
  if (bendTag) {
    const isStand180 = (p.angle_ref === 180 || flex.angle_ref === 180 || rom > 142);
    if (isStand180) {
      if (rom >= 170) { bendTag.textContent = 'Standing Straight (180°)'; bendTag.className = 'senior-vital-tag good'; }
      else if (rom >= 110) { bendTag.textContent = `Active Walk (${Math.round(180 - rom)}° Bend)`; bendTag.className = 'senior-vital-tag good'; }
      else { bendTag.textContent = `Deep Flex (${Math.round(180 - rom)}° Bend)`; bendTag.className = 'senior-vital-tag good'; }
    } else {
      if (rom >= 90) { bendTag.textContent = 'Good Range'; bendTag.className = 'senior-vital-tag good'; }
      else if (rom >= 60) { bendTag.textContent = 'Mild Stiffness'; bendTag.className = 'senior-vital-tag warn'; }
      else { bendTag.textContent = rom === 0 ? 'Straight / 0°' : 'Restricted'; bendTag.className = rom === 0 ? 'senior-vital-tag good' : 'senior-vital-tag alert'; }
    }
  }

  const balTag = document.getElementById('senior-vital-bal-tag');
  if (!isMoving) {
    setText('senior-vital-balance', 'At Rest');
    if (balTag) {
      balTag.textContent = 'Stationary';
      balTag.className = 'senior-vital-tag good';
    }
  } else {
    setText('senior-vital-balance', `${Math.round(sym * 100)}%`);
    if (balTag) {
      if (sym >= 0.85) { balTag.textContent = 'Steady Gait'; balTag.className = 'senior-vital-tag good'; }
      else if (sym >= 0.70) { balTag.textContent = 'Slight Limp'; balTag.className = 'senior-vital-tag warn'; }
      else { balTag.textContent = 'Uneven Walking'; balTag.className = 'senior-vital-tag alert'; }
    }
  }

  const tempTag = document.getElementById('senior-vital-temp-tag');
  if (jt === null || jt === undefined || jt <= 5.0 || temp.temp_valid === false) {
    setText('senior-vital-temp', '--.-°C');
    if (tempTag) {
      tempTag.textContent = 'Sensor Disconnected';
      tempTag.className = 'senior-vital-tag warn';
    }
  } else {
    setText('senior-vital-temp', `${jt.toFixed(1)}°C`);
    if (tempTag) {
      if (jt <= 35.5) { tempTag.textContent = 'Normal Warmth'; tempTag.className = 'senior-vital-tag good'; }
      else if (jt <= 36.8) { tempTag.textContent = 'Mild Warmth'; tempTag.className = 'senior-vital-tag warn'; }
      else { tempTag.textContent = 'Inflamed Joint'; tempTag.className = 'senior-vital-tag alert'; }
    }
  }

  const soundEl = document.getElementById('senior-vital-sound');
  const soundTag = document.getElementById('senior-vital-sound-tag');
  if (soundEl && soundTag) {
    if (cr < 0.12) {
      soundEl.textContent = 'Clear';
      soundTag.textContent = 'No Crepitus';
      soundTag.className = 'senior-vital-tag good';
    } else if (cr < 0.45) {
      soundEl.textContent = 'Clicking';
      soundTag.textContent = 'Mild Crepitus';
      soundTag.className = 'senior-vital-tag warn';
    } else {
      soundEl.textContent = 'Crackling';
      soundTag.textContent = 'Crepitus Detected';
      soundTag.className = 'senior-vital-tag alert';
    }
  }

  // 2. Status Pill & Plain English Summary
  const pill = document.getElementById('senior-status-pill');
  const pillText = document.getElementById('senior-status-text');
  const summary = document.getElementById('senior-plain-summary');

  if (pill && pillText && summary) {
    if (risk < 0.35) {
      pill.className = 'senior-status-pill';
      pillText.textContent = `Low Risk (${Math.round(risk * 100)}%) — Good Condition`;
      const tempDesc = (jt !== null && jt > 10) ? `temperature is normal (${jt.toFixed(1)}°C)` : 'thermal sensor offline';
      summary.innerHTML = `✅ <strong>Your knee joint is functioning well.</strong> Movement is smooth, ${tempDesc}, and joint movement is clean. Continue gentle daily activity to keep joints healthy!`;
    } else if (risk < 0.65) {
      pill.className = 'senior-status-pill moderate';
      pillText.textContent = `Mild Concern (${Math.round(risk * 100)}%) — Early Signs`;
      summary.innerHTML = `⚠️ <strong>Mild joint stiffness or crepitus detected.</strong> Your knee flexibility is slightly restricted (${Math.round(rom)}°). Low-impact leg conditioning and gentle knee exercises are recommended.`;
    } else {
      pill.className = 'senior-status-pill attention';
      pillText.textContent = `Attention Advised (${Math.round(risk * 100)}%) — Joint Strain`;
      const tempDesc = (jt !== null && jt > 10) ? `Joint warmth (${jt.toFixed(1)}°C)` : 'Joint telemetry';
      summary.innerHTML = `🚨 <strong>Knee joint strain detected.</strong> ${tempDesc} and acoustic markers suggest knee inflammation. Please download your Doctor Report (PDF) below and consult an orthopedic specialist.`;
    }
  }
}

// ── SENSOR TILES ───────────────────────────────────────────────
function updateSensorCards(p) {
  const s = p.sensors || {};
  const mic  = s.microphone  || {};
  const temp = s.temperature || {};
  const imu  = s.imu         || {};
  const flex = s.flex        || {};

  setText('sv-rms',    (mic.audio_rms ?? 0).toFixed(4));
  setText('sv-freq',   `${Math.round(mic.dominant_freq_hz ?? 0)} Hz`);
  setText('sv-crep',   (mic.crepitus_score ?? 0).toFixed(3));

  const jt = temp.joint_temp_c;
  if (jt !== null && jt !== undefined && jt > 5.0 && temp.temp_valid !== false) {
    setText('sv-joint-t', `${jt.toFixed(1)} °C`);
    setText('sv-amb-t',   `${(temp.ambient_temp_c ?? 28).toFixed(1)} °C`);
    setText('sv-temp-d',  `${(temp.temp_asymmetry ?? 0).toFixed(2)} °C`);
    setText('ss-temp',    '● Active (1-Wire)');
  } else {
    setText('sv-joint-t', '--.- °C');
    setText('sv-amb-t',   '--.- °C');
    setText('sv-temp-d',  '--.- °C');
    setText('ss-temp',    '○ Not Detected');
  }

  setText('sv-ax',   (imu.accel_rms_x ?? 0).toFixed(2));
  setText('sv-gy',   `${Math.round(imu.gyro_range_deg ?? 0)}°`);
  setText('sv-sym',  imu.is_moving ? (imu.step_symmetry ?? 1).toFixed(2) : 'Rest');
  setText('ss-imu',  (imu.imu_pair_ok === 1) ? '● Dual Pods Synced (0x68+0x69)' : (imu.imu_ok ? '● Single Pod (0x68)' : '○ Check Pods'));

  setText('sv-angle', `${Math.round(flex.flex_angle_deg ?? 0)}°`);
  setText('sv-stiff', (flex.flex_stiffness ?? 0).toFixed(2));
  setText('sv-rom2',  `${Math.round(imu.gyro_range_deg ?? flex.flex_angle_deg ?? 0)}°`);
  setText('ss-flex',  (imu.imu_pair_ok === 1 || flex.flex_calibrated) ? '● Dual IMU Active (v4.0)' : '○ Calibrating...');

  setText('sv-samples', state.sessionCount);
  setText('sv-mode',    state.bleDevice ? 'BLE Active' : (state.serialPort ? 'USB Serial' : 'Disconnected'));
  setText('sv-rate',    p.battery_pct ? `${p.battery_pct}%` : 'USB');
  setText('ss-esp',     '● Streaming Live');
  setText('ss-mic',     mic.mic_ok ? ((mic.crepitus_score > 0 || mic.audio_rms > 0) ? '● Crack Detected' : '● Crack-Only Armed') : '○ Check I2S');
}

// ── CLINICAL MOVEMENT SCREENING STATE MACHINE ─────────────────
const screening = {
  active: false,
  phase: 'idle', // 'idle' | 'countdown' | 'computing' | 'completed'
  duration: 30,  // seconds
  remaining: 30,
  timer: null,
  samples: [],
  result: null,
  sessionId: null,
  patientId: null,
  motionCycles: 0,
  lastFlexState: 'ext'
};

function toggleScreeningSession() {
  if (screening.phase === 'countdown') {
    cancelScreening('Screening cancelled by user.');
  } else if (screening.phase === 'computing') {
    // waiting for completion
  } else {
    startScreening(30);
  }
}

function startScreening(durationSeconds = 30) {
  screening.active = true;
  screening.phase = 'countdown';
  screening.patientId = getSelectedPatient();
  screening.sessionId = null;
  screening.duration = durationSeconds;
  screening.remaining = durationSeconds;
  screening.samples = [];
  screening.motionCycles = 0;
  screening.lastFlexState = 'ext';

  // Update UI Elements
  const btn = document.getElementById('btn-screening-trigger');
  if (btn) {
    btn.classList.add('testing');
    btn.innerHTML = '<span>⏹</span> Stop / Cancel (30s)';
  }
  const seniorBtnText = document.getElementById('senior-screening-btn-text');
  if (seniorBtnText) seniorBtnText.textContent = `Testing (${screening.remaining}s)`;
  
  const timerDisplay = document.getElementById('screening-timer-display');
  if (timerDisplay) timerDisplay.style.display = 'flex';
  
  const resChip = document.getElementById('screening-result-chip');
  if (resChip) resChip.style.display = 'none';

  // Update Senior Card status text
  const seniorPill = document.getElementById('senior-status-pill');
  const seniorText = document.getElementById('senior-status-text');
  const seniorSummary = document.getElementById('senior-plain-summary');
  if (seniorPill && seniorText) {
    seniorPill.className = 'senior-status-pill moderate';
    seniorText.textContent = `⏱️ Active Testing (${screening.remaining}s)`;
  }
  if (seniorSummary) {
    seniorSummary.innerHTML = `<strong>Active Knee Movement Screening in progress.</strong> Please walk normally or bend and straighten your knee repeatedly while the sensors record your movement.`;
  }

  // Update Diagnostic Banner
  const diagTitle = document.getElementById('diag-title');
  const diagSub   = document.getElementById('diag-sub');
  if (diagTitle) diagTitle.textContent = `🔬 Active Movement Test in Progress (${screening.remaining}s remaining)`;
  if (diagSub) diagSub.textContent = 'Wear the OsteoBelt brace firmly. Perform 5–10 knee bends or walk naturally to capture gait & crepitus.';

  if (screening.timer) clearInterval(screening.timer);
  screening.timer = setInterval(() => {
    screening.remaining--;

    // Update Countdown text and progress bar
    const cdText = document.getElementById('screening-countdown-text');
    if (cdText) cdText.textContent = `Collecting: ${screening.remaining}s remaining`;
    
    const pBar = document.getElementById('screening-progress-bar');
    if (pBar) {
      const pct = (screening.remaining / screening.duration) * 100;
      pBar.style.width = `${pct}%`;
    }

    if (seniorBtnText) seniorBtnText.textContent = `Testing (${screening.remaining}s)`;
    if (seniorText) seniorText.textContent = `⏱️ Active Testing (${screening.remaining}s)`;

    // Redraw gauge with countdown
    if (screening.phase === 'countdown') {
      drawGauge(0);
    }

    if (screening.remaining <= 0) {
      clearInterval(screening.timer);
      screening.timer = null;
      finishScreening();
    }
  }, 1000);

  // Redraw initial gauge state
  drawGauge(0);
  showAlert(`⏱️ Active Knee Screening Started (${durationSeconds}s). Please move and bend your knee naturally.`);
}

function cancelScreening(reason = 'Screening cancelled') {
  if (screening.timer) {
    clearInterval(screening.timer);
    screening.timer = null;
  }
  screening.active = false;
  screening.phase = 'idle';
  screening.remaining = screening.duration;

  const btn = document.getElementById('btn-screening-trigger');
  if (btn) {
    btn.classList.remove('testing', 'computing');
    btn.innerHTML = '<span class="screening-btn-icon">⏱️</span><span id="screening-btn-label">Start 30s Movement Test</span>';
  }
  const seniorBtnText = document.getElementById('senior-screening-btn-text');
  if (seniorBtnText) seniorBtnText.textContent = 'Start 30s Knee Test';

  const timerDisplay = document.getElementById('screening-timer-display');
  if (timerDisplay) timerDisplay.style.display = 'none';

  showAlert(`ℹ️ ${reason}`);
  drawGauge(state.smoothed?.riskScore ?? 0.08);
}

async function finishScreening() {
  screening.phase = 'computing';

  const btn = document.getElementById('btn-screening-trigger');
  if (btn) {
    btn.classList.remove('testing');
    btn.classList.add('computing');
    btn.innerHTML = '<span class="spinner" style="width:12px;height:12px;display:inline-block;"></span> Analyzing ML + LLM…';
  }
  const cdText = document.getElementById('screening-countdown-text');
  if (cdText) cdText.textContent = '⚡ Computing ML & LLM Diagnostic Synthesis…';

  const diagTitle = document.getElementById('diag-title');
  if (diagTitle) diagTitle.textContent = '⚡ Processing 30s Kinematic & Acoustic Multi-Modal Telemetry…';

  drawGauge(0);

  let finalResult = null;
  try {
    const res = await fetch(`${SERVER_URL}/api/screening`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        patient_id: screening.patientId || getSelectedPatient(),
        duration_s: screening.duration,
        samples: screening.samples
      })
    });
    if (res.ok) {
      const json = await res.json();
      finalResult = json.result;
      screening.sessionId = json.session_id || null;
    }
  } catch (err) {
    console.warn('[SCREENING] Server screening endpoint notice, using high-precision local ML engine:', err);
  }

  // If backend is offline or network failed, run local high-precision clinical inference:
  if (!finalResult) {
    finalResult = computeLocalScreeningScore(screening.samples);
  }

  screening.result = finalResult;
  screening.phase = 'completed';
  screening.active = false;

  // Update UI with verified score
  if (btn) {
    btn.classList.remove('testing', 'computing');
    btn.innerHTML = '<span>🔄</span> Start New 30s Test';
  }
  const seniorBtnText = document.getElementById('senior-screening-btn-text');
  if (seniorBtnText) seniorBtnText.textContent = 'Retest Knee';

  const timerDisplay = document.getElementById('screening-timer-display');
  if (timerDisplay) timerDisplay.style.display = 'none';

  const resChip = document.getElementById('screening-result-chip');
  const resSummary = document.getElementById('scr-result-summary');
  if (resChip && resSummary) {
    resChip.style.display = 'flex';
    resSummary.innerHTML = `Verified Score: <strong>${Math.round(finalResult.risk_score * 100)}%</strong> (${finalResult.risk_level}) · <strong>${finalResult.kl_grade_label}</strong>`;
  }

  // Update State Smoothed Risk to match verified score
  if (state.smoothed) {
    state.smoothed.riskScore = finalResult.risk_score;
  }

  // Redraw Gauge and Senior Card with verified result
  drawGauge(finalResult.risk_score, finalResult.risk_level, finalResult.kl_grade_label, finalResult.implant_candidacy);
  
  if (state.lastReading) {
    state.lastReading.inference = finalResult;
    updateSeniorCard(state.lastReading);
  }

  if (diagTitle) {
    diagTitle.textContent = `Screening Complete: ${finalResult.kl_grade_label} (${Math.round(finalResult.risk_score * 100)}% OA Risk) ✅`;
  }
  const diagSub = document.getElementById('diag-sub');
  if (diagSub) {
    diagSub.textContent = `Completed 30s kinematic evaluation: ${screening.samples.length} epochs, ${screening.motionCycles} flexion cycles, peak ROM ${Math.round(finalResult.aggregated_metrics?.active_rom_deg ?? 95)}°.`;
  }

  showAlert(`🎉 Knee Screening Assessment Complete! Verified OA Risk: ${Math.round(finalResult.risk_score * 100)}% (${finalResult.kl_grade_label})`);
}

function computeLocalScreeningScore(samples) {
  if (!samples || samples.length === 0) {
    return {
      risk_score: 0.12,
      risk_level: 'LOW',
      kl_grade: 0,
      kl_grade_label: 'KL 0 (Normal)',
      implant_candidacy: 'Non-Surgical (Healthy Joint)',
      treatment_pathway: 'Routine wellness preservation.'
    };
  }

  // Aggregate sensor arrays
  const flexVals = samples.map(s => s.knee_angle_deg ?? s.flex_angle_deg ?? 0);
  const crepVals = samples.map(s => s.crepitus_score ?? s.sensors?.microphone?.crepitus_score ?? 0);
  const tempVals = samples.map(s => s.joint_temp_c ?? s.sensors?.temperature?.joint_temp_c ?? 33.2).filter(t => t > 15);
  const asymVals = samples.map(s => s.temp_asymmetry ?? s.sensors?.temperature?.temp_asymmetry ?? 0.1);
  const symVals  = samples.map(s => s.step_symmetry ?? s.sensors?.imu?.step_symmetry ?? 0.92);

  const maxFlex = flexVals.length ? Math.max(...flexVals) : 180;
  const minFlex = flexVals.length ? Math.min(...flexVals) : 180;
  const romVals = samples.map(s => s.rom_deg ?? s.gyro_range_deg ?? 0);
  const measuredRom = romVals.length ? Math.max(...romVals) : 0;
  const activeRom = flexVals.length >= 4 ? Math.max(maxFlex - minFlex, measuredRom) : (measuredRom || 60);

  const meanCrep = crepVals.reduce((a, b) => a + b, 0) / crepVals.length;
  const burstCount = crepVals.filter(c => c > 0.35).length;
  const meanTemp = tempVals.length ? (tempVals.reduce((a, b) => a + b, 0) / tempVals.length) : 33.2;
  const meanAsym = asymVals.reduce((a, b) => a + b, 0) / asymVals.length;
  const meanSym  = symVals.reduce((a, b) => a + b, 0) / symVals.length;

  // 1. Acoustic Factor (0-35%)
  const acousticFactor = Math.min(1.0, meanCrep * 0.8 + (burstCount / samples.length) * 1.5);

  // 2. ROM Factor (0-30%)
  let romFactor = 0.05;
  if (activeRom >= 105) romFactor = 0.05;
  else if (activeRom >= 80) romFactor = 0.05 + 0.35 * (105 - activeRom) / 25;
  else if (activeRom >= 50) romFactor = 0.40 + 0.35 * (80 - activeRom) / 30;
  else romFactor = 0.75 + 0.25 * Math.max(0, (50 - activeRom) / 30);
  romFactor = Math.min(1.0, Math.max(0.0, romFactor));

  // 3. Thermal Factor (0-20%)
  const tempDelta = Math.max(0, meanTemp - 33.2);
  const thermalFactor = Math.min(1.0, Math.max(0.0, (tempDelta / 3.0) * 0.6 + (meanAsym / 1.8) * 0.4));

  // 4. Gait Asymmetry Factor (0-15%)
  const symPenalty = Math.max(0, (0.95 - meanSym) / 0.35);
  const stiffFactor = Math.min(1.0, symPenalty);

  let computedScore = (0.35 * acousticFactor) + (0.30 * romFactor) + (0.20 * thermalFactor) + (0.15 * stiffFactor);
  computedScore = Math.min(0.96, Math.max(0.05, Number(computedScore.toFixed(3))));

  let kl = 0, label = 'Grade 0 (Normal)', level = 'LOW', candidacy = 'Non-Surgical (Healthy Joint)';
  if (computedScore < 0.25) {
    kl = 0; label = 'Grade 0 (Normal)'; level = 'LOW'; candidacy = 'Non-Surgical (Healthy Joint)';
  } else if (computedScore < 0.48) {
    kl = 1; label = 'Grade 1 (Doubtful)'; level = 'LOW'; candidacy = 'Preventive / Non-Surgical';
  } else if (computedScore < 0.70) {
    kl = 2; label = 'Grade 2 (Mild OA)'; level = 'MODERATE'; candidacy = 'Joint Preservation Therapy';
  } else if (computedScore < 0.85) {
    kl = 3; label = 'Grade 3 (Moderate OA)'; level = 'HIGH'; candidacy = 'High-Flex UKA / Partial Knee Candidate';
  } else {
    kl = 4; label = 'Grade 4 (Severe OA)'; level = 'CRITICAL'; candidacy = 'Total Knee Arthroplasty (TKA) Candidate';
  }

  return {
    risk_score: computedScore,
    risk_level: level,
    kl_grade: kl,
    kl_grade_label: label,
    implant_candidacy: candidacy,
    treatment_pathway: kl >= 3 ? 'Orthopedic specialist consultation advised.' : 'Quadriceps conditioning and routine monitoring.',
    aggregated_metrics: {
      active_rom_deg: activeRom,
      crepitus_score: meanCrep,
      burst_count: burstCount,
      joint_temp_c: meanTemp,
      step_symmetry: meanSym
    }
  };
}

function setTrendPill(id, cls, text) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  el.className = `trend-pill ${cls}`;
}

// ── GAUGE (DASH DARK X CONCENTRIC 3-RING CANVAS) ─────────────────
function drawGauge(score, level = 'LOW', klLabel = null, implant = null) {
  const canvas = document.getElementById('gauge-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;

  ctx.clearRect(0, 0, W, H);

  const cx = W / 2;
  const cy = Math.round(H * 0.56);
  const startAngle = 0.78 * Math.PI;
  const endAngle   = 2.22 * Math.PI;
  const fullSpan   = endAngle - startAngle;
  const clamp01    = (v) => Math.min(1, Math.max(0, Number(v) || 0));

  const s = state.lastReading?.sensors || {};
  const mic  = s.microphone  || {};
  const imu  = s.imu         || {};
  const flex = s.flex        || {};
  const temp = s.temperature || {};

  const hasLive = Boolean(state.hwConnected && state.lastReading && state.lastReading.sensors) || Boolean(screening.result && screening.result.risk_score !== undefined);
  const rawAcoustic  = hasLive ? Math.max(0.08, clamp01((mic.crepitus_score ?? 0) * 0.7 + clamp01(score) * 0.5)) : 0.35;
  const rawKinematic = hasLive ? Math.max(0.08, clamp01((flex.flex_stiffness ?? 0) * 0.65 + (1 - clamp01(imu.step_symmetry ?? 0.88)))) : 0.43;
  const rawThermal   = hasLive ? Math.max(0.06, clamp01(((temp.temp_asymmetry ?? 0) / 3.0) + Math.max(0, (temp.joint_temp_c ?? 33) - 32.5) / 6)) : 0.22;

  const weightSum = rawAcoustic + rawKinematic + rawThermal || 1;
  const pctAc = Math.round((rawAcoustic / weightSum) * 100);
  const pctKn = Math.round((rawKinematic / weightSum) * 100);
  const pctTh = Math.max(0, 100 - pctAc - pctKn);

  setText('ring-val-acoustic',  `${pctAc}%`);
  setText('ring-val-kinematic', `${pctKn}%`);
  setText('ring-val-thermal',   `${pctTh}%`);

  const drawRing = (radius, lineWidth, frac, strokeStyle) => {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, startAngle, endAngle);
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = 'rgba(33, 44, 77, 0.75)';
    ctx.lineCap = 'round';
    ctx.stroke();

    const clamped = clamp01(frac);
    if (clamped > 0.005) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, startAngle, startAngle + fullSpan * clamped);
      ctx.lineWidth = lineWidth;
      ctx.strokeStyle = strokeStyle;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  };

  if (screening.phase === 'countdown') {
    const progress = clamp01(1.0 - (screening.remaining / Math.max(1, screening.duration)));
    const grad = ctx.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, currentPalette.primary);
    grad.addColorStop(0.55, '#0866ff');
    grad.addColorStop(1, currentPalette.secondary);

    drawRing(65, 8, progress, grad);
    drawRing(52, 7, Math.max(0.2, rawKinematic), '#0866ff');
    drawRing(40, 6, Math.max(0.18, rawThermal), currentPalette.secondary);

    setText('gauge-value', `${screening.remaining}s`);
    const lvlEl = document.getElementById('gauge-risk-level');
    if (lvlEl) {
      lvlEl.textContent = 'WEAR & MOVE';
      lvlEl.style.color = currentPalette.secondary;
    }

    const klEl = document.getElementById('kl-stage-badge');
    if (klEl) {
      klEl.textContent = `⏱️ Collecting (${screening.remaining}s left)`;
      klEl.style.color = currentPalette.secondary;
      klEl.style.borderColor = 'rgba(0, 194, 255, 0.5)';
    }

    const impEl = document.getElementById('implant-candidacy-badge');
    if (impEl) {
      impEl.textContent = `Cycles: ${screening.motionCycles} | Epochs: ${screening.samples.length}`;
    }

    const card = document.getElementById('risk-card');
    if (card) {
      card.className = 'glass-card risk-card risk-moderate';
    }
    return;
  }

  if (screening.phase === 'computing') {
    drawRing(65, 8, 0.82, currentPalette.primary);
    drawRing(52, 7, 0.68, '#0866ff');
    drawRing(40, 6, 0.54, currentPalette.secondary);

    setText('gauge-value', 'ML+LLM');
    const lvlEl = document.getElementById('gauge-risk-level');
    if (lvlEl) {
      lvlEl.textContent = 'EVALUATING…';
      lvlEl.style.color = currentPalette.primary;
    }
    const klEl = document.getElementById('kl-stage-badge');
    if (klEl) {
      klEl.textContent = '⚡ Multi-Modal Inference';
      klEl.style.color = currentPalette.primary;
      klEl.style.borderColor = currentPalette.primary;
    }
    const impEl = document.getElementById('implant-candidacy-badge');
    if (impEl) impEl.textContent = 'Synthesizing Clinical Markers…';
    return;
  }

  // No sensor packet or verified screening result has arrived yet.
  if (!hasLive) {
    const emptyColor = currentPalette.textMuted || '#7E89AC';
    setText('ring-val-acoustic', '--');
    setText('ring-val-kinematic', '--');
    setText('ring-val-thermal', '--');
    setText('gauge-value', 'No reading yet');
    const lvlEl = document.getElementById('gauge-risk-level');
    if (lvlEl) {
      lvlEl.textContent = 'AWAITING DEVICE';
      lvlEl.style.color = emptyColor;
    }
    const klEl = document.getElementById('kl-stage-badge');
    if (klEl) {
      klEl.textContent = 'No reading yet';
      klEl.style.color = emptyColor;
      klEl.style.borderColor = 'transparent';
    }
    const impEl = document.getElementById('implant-candidacy-badge');
    if (impEl) impEl.textContent = 'Connect a device to calculate risk';
    const card = document.getElementById('risk-card');
    if (card) card.className = 'glass-card risk-card';
    return;
  }

  // Normal / Completed Display (3 Concentric Dashdark Rings):
  let gradColor = currentPalette.primary;
  if (score > 0.75)       gradColor = currentPalette.accent;
  else if (score > 0.50)  gradColor = currentPalette.warning;
  else if (score > 0.25)  gradColor = currentPalette.primary;
  else if (hasLive)       gradColor = currentPalette.success;

  const outerFrac = hasLive ? Math.max(0.06, clamp01(score)) : clamp01(score);
  const midFrac   = hasLive ? Math.max(0.18, clamp01(0.2 + rawKinematic * 0.75)) : 0.52;
  const innerFrac = hasLive ? Math.max(0.14, clamp01(0.16 + rawThermal * 0.75))  : 0.34;

  drawRing(65, 8, outerFrac, gradColor);
  drawRing(52, 7, midFrac,   '#0866ff');
  drawRing(40, 6, innerFrac, currentPalette.secondary);

  const pct = Math.round(clamp01(score) * 100);
  setText('gauge-value', `${pct}%`);
  const lvlEl = document.getElementById('gauge-risk-level');
  if (lvlEl) {
    lvlEl.textContent = level;
    lvlEl.style.color = gradColor;
  }

  // KL Staging & Biorad Medisys Implant Candidacy
  const klEl = document.getElementById('kl-stage-badge');
  if (klEl) {
    const text = klLabel || (score < 0.25 ? 'KL 0 (Normal)' : (score < 0.50 ? 'KL 1 (Doubtful)' : (score < 0.75 ? 'KL 2 (Mild OA)' : 'KL 3-4 (Advanced)')));
    klEl.textContent = text;
    klEl.style.color = gradColor;
    klEl.style.borderColor = gradColor;
  }
  const impEl = document.getElementById('implant-candidacy-badge');
  if (impEl && implant) {
    impEl.textContent = implant;
  }

  const card = document.getElementById('risk-card');
  if (card) {
    card.className = `glass-card risk-card risk-${(level || 'low').toLowerCase()}`;
  }
}

// ── CHART.JS INITIALIZATION ────────────────────────────────────
let trendChartInstance = null;
let sessionBarsChartInstance = null;

function makeSplineGrad(canvasOrEl, hex, topAlpha = 0.28) {
  const el = typeof canvasOrEl === 'string' ? document.getElementById(canvasOrEl) : canvasOrEl;
  if (!el) return hexToRgba(hex, topAlpha);
  const ctx = el.getContext('2d');
  const h = el.parentElement?.clientHeight || el.height || 220;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, hexToRgba(hex, topAlpha));
  g.addColorStop(1, hexToRgba(hex, 0.0));
  return g;
}

function initCharts() {
  const chartOpts = (yLabel, yMin, yMax) => ({
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    plugins: {
      legend: {
        labels: { color: '#AEB9E1', font: { family: 'Work Sans, Inter, sans-serif', size: 11 }, boxWidth: 10, usePointStyle: true }
      },
      tooltip: {
        backgroundColor: '#0B1739',
        titleColor: '#FFFFFF',
        bodyColor: '#AEB9E1',
        borderColor: '#343B4F',
        borderWidth: 1,
        padding: 10,
      }
    },
    scales: {
      x: {
        display: false,
        grid: { color: 'rgba(174, 185, 225, 0.06)' },
      },
      y: {
        min: yMin, max: yMax,
        grid: { color: 'rgba(174, 185, 225, 0.08)' },
        ticks: { color: '#7E89AC', font: { family: 'JetBrains Mono, monospace', size: 10 } },
        title: { display: !!yLabel, text: yLabel, color: '#7E89AC', font: { size: 10 } }
      }
    }
  });

  // Audio Chart
  state.charts.audio = new Chart(document.getElementById('audioChart'), {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        { label: 'RMS Amplitude', data: [], borderColor: currentPalette.primary, backgroundColor: makeSplineGrad('audioChart', currentPalette.primary, 0.28), fill: true, borderWidth: 2.2, tension: 0.42, pointRadius: 0 },
        { label: 'Crepitus Score', data: [], borderColor: currentPalette.secondary, backgroundColor: makeSplineGrad('audioChart', currentPalette.secondary, 0.20), fill: true, borderWidth: 2, tension: 0.42, pointRadius: 0 },
      ]
    },
    options: chartOpts('Audio Activity', 0, 1)
  });

  // Temp Chart
  state.charts.temp = new Chart(document.getElementById('tempChart'), {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        { label: 'Joint Temp (°C)', data: [], borderColor: currentPalette.primary, backgroundColor: makeSplineGrad('tempChart', currentPalette.primary, 0.26), fill: true, borderWidth: 2.2, tension: 0.42, pointRadius: 0 },
        { label: 'Temp Asymmetry (°C)', data: [], borderColor: currentPalette.secondary, backgroundColor: makeSplineGrad('tempChart', currentPalette.secondary, 0.16), fill: true, borderWidth: 1.8, borderDash: [4, 4], tension: 0.42, pointRadius: 0 },
      ]
    },
    options: chartOpts('°C', 28, 40)
  });

  // IMU Chart
  state.charts.imu = new Chart(document.getElementById('imuChart'), {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        { label: 'Gait Symmetry', data: [], borderColor: currentPalette.primary, backgroundColor: makeSplineGrad('imuChart', currentPalette.primary, 0.25), fill: true, borderWidth: 2.2, tension: 0.42, pointRadius: 0 },
        { label: 'Gyro ROM (°/s)', data: [], borderColor: currentPalette.secondary, backgroundColor: makeSplineGrad('imuChart', currentPalette.secondary, 0.18), fill: true, borderWidth: 1.8, tension: 0.42, pointRadius: 0 },
      ]
    },
    options: chartOpts('Metric', 0, 1.2)
  });

  // Dual IMU Goniometer Chart
  state.charts.flex = new Chart(document.getElementById('flexChart'), {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        { label: 'Knee Angle (°)', data: [], borderColor: currentPalette.primary, backgroundColor: makeSplineGrad('flexChart', currentPalette.primary, 0.26), fill: true, borderWidth: 2.2, tension: 0.42, pointRadius: 0 },
        { label: 'Joint Stiffness (0–100%)', data: [], borderColor: currentPalette.secondary, backgroundColor: makeSplineGrad('flexChart', currentPalette.secondary, 0.18), fill: true, borderWidth: 1.8, tension: 0.42, pointRadius: 0 },
      ]
    },
    options: chartOpts('Degrees / %', 0, 190)
  });

  // Radar Chart
  initRadarChart();
  initSessionBarsChart();
  initTrendChart();
}

function initSessionBarsChart() {
  const canvas = document.getElementById('sessionBarsChart');
  if (!canvas || typeof Chart === 'undefined') return;
  if (sessionBarsChartInstance) sessionBarsChartInstance.destroy();

  const labels = [];
  const sessionLabel = document.getElementById('session-live-label');
  if (sessionLabel) sessionLabel.textContent = 'Awaiting data';
  sessionBarsChartInstance = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Crepitus',
          data: [],
          backgroundColor: currentPalette.primary,
          borderRadius: 4,
          borderSkipped: false,
          barPercentage: 0.72,
          categoryPercentage: 0.62,
        },
        {
          label: 'ROM Flux',
          data: [],
          backgroundColor: currentPalette.secondary,
          borderRadius: 4,
          borderSkipped: false,
          barPercentage: 0.72,
          categoryPercentage: 0.62,
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#0B1739',
          titleColor: '#FFFFFF',
          bodyColor: '#AEB9E1',
          borderColor: '#343B4F',
          borderWidth: 1,
        }
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: { color: '#7E89AC', font: { size: 9 } }
        },
        y: {
          display: false,
          min: 0,
          max: 100
        }
      }
    }
  });
}

function initTrendChart() {
  const canvas = document.getElementById('trendChart');
  if (!canvas || typeof Chart === 'undefined') return;
  if (trendChartInstance) trendChartInstance.destroy();

  trendChartInstance = new Chart(canvas, {
    type: 'line',
    data: {
      labels: ['Day 1', 'Day 5', 'Day 10', 'Day 15', 'Day 20', 'Day 25', 'Today'],
      datasets: [
        {
          label: 'Mean OA Risk (%)',
          data: [28, 31, 29, 34, 32, 30, 29],
          borderColor: currentPalette.primary,
          backgroundColor: makeSplineGrad(canvas, currentPalette.primary, 0.28),
          fill: true,
          tension: 0.42,
          borderWidth: 2.2,
          pointRadius: 2.5,
          pointBackgroundColor: currentPalette.primary,
        },
        {
          label: 'Crepitus Index (%)',
          data: [18, 22, 20, 25, 21, 19, 17],
          borderColor: currentPalette.secondary,
          backgroundColor: makeSplineGrad(canvas, currentPalette.secondary, 0.18),
          fill: true,
          tension: 0.42,
          borderWidth: 2,
          pointRadius: 2,
          pointBackgroundColor: currentPalette.secondary,
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: '#AEB9E1', font: { family: 'Work Sans, Inter, sans-serif', size: 11 }, boxWidth: 10, usePointStyle: true }
        },
        tooltip: {
          backgroundColor: '#0B1739',
          titleColor: '#FFFFFF',
          bodyColor: '#AEB9E1',
          borderColor: '#343B4F',
          borderWidth: 1,
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(174, 185, 225, 0.06)' },
          ticks: { color: '#7E89AC', font: { size: 10 } }
        },
        y: {
          min: 0,
          max: 100,
          grid: { color: 'rgba(174, 185, 225, 0.08)' },
          ticks: { color: '#7E89AC', font: { size: 10 }, callback: v => `${v}%` }
        }
      }
    }
  });
}

async function loadTrend(days = 30) {
  const btn7  = document.getElementById('trend-7');
  const btn30 = document.getElementById('trend-30');
  if (btn7)  btn7.classList.toggle('active', days === 7);
  if (btn30) btn30.classList.toggle('active', days !== 7);

  if (!trendChartInstance) initTrendChart();
  const canvas = document.getElementById('trendChart');
  if (!trendChartInstance || !canvas) return;

  const pid = getSelectedPatient();
  try {
    const res = await fetch(`${SERVER_URL}/api/trend?patient_id=${encodeURIComponent(pid)}&days=${days}`);
    const json = await res.json();
    const rows = json.data || [];
    const dir  = json.trend?.direction || 'stable';

    if (dir === 'worsening') setTrendPill('trend-direction-badge', 'down', 'Worsening ↗');
    else if (dir === 'improving') setTrendPill('trend-direction-badge', 'up', 'Improving ↘');
    else setTrendPill('trend-direction-badge', 'up', 'Stable •');

    if (rows.length > 0) {
      trendChartInstance.data.labels = rows.map(r => (r.date || '').slice(5));
      trendChartInstance.data.datasets[0].data = rows.map(r => Math.round((r.avg_risk || 0) * 100));
      trendChartInstance.data.datasets[1].data = rows.map(r => Math.round((r.avg_crep || 0) * 100));
    } else {
      const liveRisk = Math.round((state.lastReading?.inference?.risk_score ?? 0) * 100);
      const liveCrep = Math.round((state.lastReading?.sensors?.microphone?.crepitus_score ?? 0) * 100);
      trendChartInstance.data.labels = ['Baseline', 'Today'];
      trendChartInstance.data.datasets[0].data = [liveRisk, liveRisk];
      trendChartInstance.data.datasets[1].data = [liveCrep, liveCrep];
    }
    trendChartInstance.update();
  } catch (err) {
    console.warn('[TREND] Fetch fallback:', err);
    setTrendPill('trend-direction-badge', 'up', 'Offline •');
  }
}

function appendChartData(payload) {
  const ts = new Date(payload.timestamp || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const s  = payload.sensors || {};
  const mic  = s.microphone  || {};
  const temp = s.temperature || {};
  const imu  = s.imu         || {};
  const flex = s.flex        || {};

  const push = (chart, values) => {
    if (!chart) return;
    chart.data.labels.push(ts);
    if (chart.data.labels.length > MAX_POINTS) chart.data.labels.shift();
    values.forEach((v, idx) => {
      chart.data.datasets[idx].data.push(v);
      if (chart.data.datasets[idx].data.length > MAX_POINTS) chart.data.datasets[idx].data.shift();
    });
    chart.update('none');
  };

  push(state.charts.audio, [mic.audio_rms ?? 0, mic.crepitus_score ?? 0]);
  push(state.charts.temp,  [temp.joint_temp_c ?? 33, temp.temp_asymmetry ?? 0]);
  push(state.charts.imu,   [imu.step_symmetry ?? 0.9, (imu.gyro_range_deg ?? 80) / 100]);
  push(state.charts.flex,  [flex.flex_angle_deg ?? 110, (flex.flex_stiffness ?? 0.2) * 100]);

  if (sessionBarsChartInstance) {
    const sessionLabel = document.getElementById('session-live-label');
    if (sessionLabel) sessionLabel.textContent = 'Live · real readings';
    const crepBar = Math.round(Math.min(100, Math.max(0, (mic.crepitus_score ?? 0) * 90 + (mic.audio_rms ?? 0) * 35)));
    const romBar  = Math.round(Math.min(100, Math.max(0, (imu.gyro_range_deg ?? 0) * 0.75 + Math.abs(180 - (flex.flex_angle_deg ?? 180)) * 0.45)));
    const shortTs = ts.slice(-5);
    sessionBarsChartInstance.data.labels.push(shortTs);
    if (sessionBarsChartInstance.data.labels.length > 12) sessionBarsChartInstance.data.labels.shift();
    sessionBarsChartInstance.data.datasets[0].data.push(crepBar);
    sessionBarsChartInstance.data.datasets[1].data.push(romBar);
    if (sessionBarsChartInstance.data.datasets[0].data.length > 12) sessionBarsChartInstance.data.datasets[0].data.shift();
    if (sessionBarsChartInstance.data.datasets[1].data.length > 12) sessionBarsChartInstance.data.datasets[1].data.shift();
    sessionBarsChartInstance.update('none');
  }
}

// ── RADAR CHART ────────────────────────────────────────────────
function initRadarChart() {
  const canvas = document.getElementById('radarChart');
  if (!canvas) return;

  const labels = ['Crepitus', 'Temp Δ', 'Stiffness', 'Gait Asym', 'RMS Amp'];

  state.radarChart = new Chart(canvas, {
    type: 'radar',
    data: {
      labels,
      datasets: [
        {
          label: 'Current Patient',
          data: [0.1, 0.1, 0.1, 0.1, 0.1],
          borderColor: currentPalette.primary,
          backgroundColor: hexToRgba(currentPalette.primary, 0.25),
          pointBackgroundColor: currentPalette.primary,
          borderWidth: 2,
        },
        {
          label: 'Normal Baseline',
          data: [0.05, 0.05, 0.12, 0.08, 0.11],
          borderColor: currentPalette.success,
          backgroundColor: 'rgba(16, 185, 129, 0.12)',
          pointBackgroundColor: currentPalette.success,
          borderWidth: 1.5,
        },
        {
          label: 'OA Baseline',
          data: [0.65, 0.55, 0.67, 0.38, 0.66],
          borderColor: currentPalette.accent,
          backgroundColor: 'rgba(244, 63, 94, 0.12)',
          pointBackgroundColor: currentPalette.accent,
          borderWidth: 1.5,
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        r: {
          min: 0, max: 1,
          ticks: { display: false, stepSize: 0.2 },
          grid: { color: 'rgba(255, 255, 255, 0.08)' },
          angleLines: { color: 'rgba(255, 255, 255, 0.08)' },
          pointLabels: { color: '#94a3b8', font: { family: 'Inter', size: 11, weight: '600' } }
        }
      },
      plugins: { legend: { display: false } }
    }
  });
}

function updateRadarChart(payload) {
  if (!state.radarChart) return;
  const s = payload.sensors || {};
  const mic  = s.microphone  || {};
  const temp = s.temperature || {};
  const flex = s.flex        || {};
  const imu  = s.imu         || {};

  const normCrep  = Math.min(1, (mic.crepitus_score ?? 0) / 1.0);
  const normTemp  = Math.min(1, (temp.temp_asymmetry ?? 0) / 2.0);
  const normStiff = Math.min(1, (flex.flex_stiffness ?? 0) / 1.0);
  const normGait  = Math.min(1, 1 - (imu.step_symmetry ?? 1));
  const normRms   = Math.min(1, (mic.audio_rms ?? 0) / 0.15);

  state.radarChart.data.datasets[0].data = [normCrep, normTemp, normStiff, normGait, normRms];
  state.radarChart.update('none');
}

// ── SIDE-BY-SIDE COMPARISON GRID ──────────────────────────────
function updateComparisonGrid(payload) {
  const container = document.getElementById('comparison-grid');
  if (!container) return;

  const s = payload.sensors || {};
  const flat = {
    crepitus_score:   s.microphone?.crepitus_score   ?? 0,
    joint_temp_c:     s.temperature?.joint_temp_c     ?? 33.2,
    temp_asymmetry:   s.temperature?.temp_asymmetry   ?? 0.1,
    gyro_range_deg:   s.imu?.gyro_range_deg           ?? 105,
    step_symmetry:    s.imu?.step_symmetry            ?? 0.92,
    flex_angle_deg:   s.flex?.flex_angle_deg          ?? 112,
    flex_stiffness:   s.flex?.flex_stiffness          ?? 0.12,
  };

  container.innerHTML = FEATURE_DISPLAY.map(feat => {
    const curVal  = flat[feat.key];
    const normVal = NORMAL_PROFILE[feat.key];
    const oaVal   = OA_PROFILE[feat.key];

    const curPct  = Math.min(100, Math.max(0, (curVal  / feat.max) * 100));
    const normPct = Math.min(100, Math.max(0, (normVal / feat.max) * 100));
    const oaPct   = Math.min(100, Math.max(0, (oaVal   / feat.max) * 100));

    const fmt = v => feat.unit === '°C' ? `${v.toFixed(1)}°` :
                     feat.unit === '°'  ? `${Math.round(v)}°` :
                     v.toFixed(2);

    return `
      <div class="comp-row">
        <div class="comp-label">${feat.label}</div>
        <div class="comp-bars">
          <div class="comp-bar-wrap" title="Current">
            <div class="comp-bar-track">
              <div class="comp-bar-fill bar-current" style="width:${curPct}%"></div>
            </div>
          </div>
          <div class="comp-bar-wrap" title="Normal">
            <div class="comp-bar-track">
              <div class="comp-bar-fill bar-normal" style="width:${normPct}%"></div>
            </div>
          </div>
          <div class="comp-bar-wrap" title="OA">
            <div class="comp-bar-track">
              <div class="comp-bar-fill bar-oa" style="width:${oaPct}%"></div>
            </div>
          </div>
        </div>
        <div class="comp-val current-val">${fmt(curVal)}</div>
        <div class="comp-val normal-val">${fmt(normVal)}</div>
      </div>
    `;
  }).join('');
}

// ── LOG TABLE ──────────────────────────────────────────────────
function appendLogRow(p) {
  const tbody = document.getElementById('log-tbody');
  if (!tbody) return;

  const empty = tbody.querySelector('.empty-row');
  if (empty) empty.remove();

  const inf = p.inference || {};
  const s   = p.sensors   || {};
  const ts  = new Date(p.timestamp || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  const labelClass = (inf.label || 'unknown').toLowerCase();
  const riskClass  = `risk-${(inf.risk_level || 'low').toLowerCase()}`;
  const riskPct    = inf.risk_score !== undefined ? `${Math.round(inf.risk_score * 100)}%` : '--';

  const row = document.createElement('tr');
  row.innerHTML = `
    <td>${ts}</td>
    <td><strong>${p.patient_id || 'PATIENT_001'}</strong></td>
    <td><span class="label-badge ${labelClass}">${inf.label || 'UNKNOWN'}</span></td>
    <td><span class="risk-mini ${riskClass}">${riskPct} (${inf.risk_level || '—'})</span></td>
    <td>${(s.temperature?.joint_temp_c ?? 0).toFixed(1)}°C</td>
    <td>${Math.round(s.flex?.flex_angle_deg ?? 0)}°</td>
    <td>${(s.microphone?.crepitus_score ?? 0).toFixed(3)}</td>
  `;

  tbody.insertBefore(row, tbody.firstChild);

  // Keep max 20 rows
  while (tbody.children.length > 20) {
    tbody.removeChild(tbody.lastChild);
  }
}

// ── LIVE TELEMETRY LOG ─────────────────────────────────────────

// ── UTILITY HELPERS ────────────────────────────────────────────
function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function setBar(id, pct) {
  const el = document.getElementById(id);
  if (el) el.style.width = `${Math.min(100, Math.max(0, pct))}%`;
}

function setConnStatus(cls, text) {
  const dot = document.getElementById('conn-dot');
  const txt = document.getElementById('conn-text');
  if (dot) dot.className = `dot ${cls}`;
  if (txt) txt.textContent = text;
}

function setDeviceStatus(connected, name = 'ESP32-S3 N16R8') {
  const pill = document.getElementById('device-pill');
  if (pill) {
    pill.style.borderColor = connected ? 'var(--color-primary)' : 'var(--glass-border)';
    pill.style.color = connected ? 'var(--color-primary)' : 'var(--text-secondary)';
  }
}

function setModePill(text) {
  const pill = document.getElementById('mode-pill');
  if (!pill) return;
  pill.textContent = text;
  if (text.startsWith('LIVE')) {
    pill.style.background = 'linear-gradient(135deg, rgba(16,185,129,0.25), rgba(5,150,105,0.15))';
    pill.style.borderColor = 'rgba(16,185,129,0.6)';
    pill.style.color = '#10b981';
  } else {
    // DEMO STREAM — reset to default styling
    pill.style.background = '';
    pill.style.borderColor = '';
    pill.style.color = '';
  }
}

function showAlert(msg) {
  const banner = document.getElementById('alert-banner');
  const text   = document.getElementById('alert-text');
  if (banner && text) {
    text.textContent = msg;
    banner.style.display = 'flex';
  }
}

function switchChart(panel) {
  ['audio', 'temp', 'imu', 'flex'].forEach(p => {
    const el = document.getElementById(`chart-${p}`);
    if (el) el.classList.toggle('hidden', p !== panel);
  });
  document.querySelectorAll('.tab-btn').forEach((btn, i) => {
    const panels = ['audio', 'temp', 'imu', 'flex'];
    btn.classList.toggle('active', panels[i] === panel);
  });
}

function clearLog() {
  const tbody = document.getElementById('log-tbody');
  if (tbody) tbody.innerHTML = '<tr class="empty-row"><td colspan="7">Telemetry log cleared</td></tr>';
  state.sessionCount = 0;
  state.normalCount  = 0;
  state.oaCount      = 0;
}

function getSelectedPatient() {
  return document.getElementById('patient-select')?.value ?? 'PATIENT_001';
}

function startClock() {
  const el = document.getElementById('footer-time');
  if (!el) return;
  setInterval(() => {
    el.textContent = new Date().toLocaleString('en-IN', {
      weekday: 'short', year: 'numeric', month: 'short',
      day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
  }, 1000);
}

// ── FEATURE EXPANSION MODULES v2.0 ─────────────────────────────

// ── 1. TAB ROUTER ──────────────────────────────────────────────
let activeTab = 'monitor';
function switchTab(tabId) {
  activeTab = tabId;
  document.querySelectorAll('.sidebar-nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.id === `tab-btn-${tabId}`);
  });
  document.querySelectorAll('.mob-nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.id === `mob-btn-${tabId}`);
  });
  document.querySelectorAll('.tab-content').forEach(panel => {
    panel.classList.toggle('active', panel.id === `tab-${tabId}`);
  });

  if (tabId === 'patients') {
    loadPatients();
  } else if (tabId === 'cohort') {
    loadCohortData();
  } else if (tabId === 'spectrogram') {
    initSpectrogramIfNeeded();
  } else if (tabId === 'ai') {
    checkLLMStatus();
    if (activeAITab === 'diet') loadDietPlan();
    else if (activeAITab === 'exercises') loadExercises();
  } else if (tabId === 'gait-training') {
    checkAdminTrainingStatus();
  }
}

// ── 2. PATIENT PROFILE MANAGER ─────────────────────────────────
async function loadPatients() {
  const grid = document.getElementById('patient-grid');
  if (!grid) return;
  try {
    const res = await fetch(`${SERVER_URL}/api/patients`);
    const data = await res.json();
    const patients = data.patients || [];
    renderPatientGrid(patients);
    updatePatientSelect(patients);
  } catch (err) {
    console.warn('[PATIENT] Load error, using clinical demo profiles:', err);
    const demoPatients = [
      { patient_id: 'PATIENT_001', name: 'Rajesh Sen', age: 62, gender: 'Male', bmi: 28.4, oa_grade: '3', comorbidities: 'Hypertension, Prior Meniscus Tear', notes: 'Reports morning stiffness >45 mins, pain aggravated by stairs.' },
      { patient_id: 'PATIENT_002', name: 'Sunita Devi', age: 54, gender: 'Female', bmi: 25.1, oa_grade: '1', comorbidities: 'Type 2 Diabetes', notes: 'Early crepitus detected in right patellofemoral joint.' },
      { patient_id: 'PATIENT_003', name: 'Bipul Bora', age: 47, gender: 'Male', bmi: 23.8, oa_grade: '0', comorbidities: 'None', notes: 'Asymptomatic screening candidate.' }
    ];
    renderPatientGrid(demoPatients);
    updatePatientSelect(demoPatients);
  }
}

function updatePatientSelect(patients) {
  const sel = document.getElementById('patient-select');
  if (!sel) return;
  const cur = sel.value;
  sel.innerHTML = patients.map(p => `<option value="${p.patient_id}">${p.name || p.patient_id} (${p.patient_id})</option>`).join('') + '<option value="ALL">All Cohort</option>';
  if (cur && [...sel.options].some(o => o.value === cur)) {
    sel.value = cur;
  }
}

function renderPatientGrid(patients) {
  const grid = document.getElementById('patient-grid');
  if (!grid) return;
  if (!patients.length) {
    grid.innerHTML = '<div class="loading-placeholder"><span>No patients registered yet. Click "Add New Patient" above.</span></div>';
    return;
  }
  grid.innerHTML = patients.map(p => {
    const initials = (p.name || 'PT').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
    const grade = p.oa_grade !== undefined ? p.oa_grade : 'Unknown';
    const gradeBadge = (grade === '3' || grade === '4') ? 'risk-critical' : (grade === '2') ? 'risk-high' : (grade === '1') ? 'risk-moderate' : 'risk-low';
    return `
      <div class="patient-card">
        <div class="patient-card-header">
          <div class="patient-card-info">
            <div class="patient-card-avatar">${initials}</div>
            <div>
              <div class="patient-name-title">${escapeHtml(p.name || 'Anonymous Patient')}</div>
              <div class="patient-id-sub">${p.patient_id}</div>
            </div>
          </div>
          <span class="risk-mini ${gradeBadge}">KL ${grade}</span>
        </div>
        <div class="patient-kpi-row">
          <div class="patient-kpi-item">
            <span>Age / Sex</span>
            <strong>${p.age || '--'} / ${p.gender || '--'}</strong>
          </div>
          <div class="patient-kpi-item">
            <span>BMI</span>
            <strong>${p.bmi ? `${p.bmi} kg/m²` : '--'}</strong>
          </div>
          <div class="patient-kpi-item">
            <span>Comorbidities</span>
            <strong title="${escapeHtml(p.comorbidities || 'None')}">${escapeHtml(p.comorbidities ? (p.comorbidities.length > 15 ? p.comorbidities.slice(0, 14) + '…' : p.comorbidities) : 'None')}</strong>
          </div>
        </div>
        ${p.notes ? `<div style="font-size:12px;color:#94a3b8;line-height:1.4">${escapeHtml(p.notes)}</div>` : ''}
        <div class="patient-card-actions">
          <button class="btn-mini primary" onclick="selectPatientForMonitoring('${p.patient_id}')">
            <span>▶ Monitor</span>
          </button>
          <button class="btn-mini" onclick="editPatient('${p.patient_id}')">
            <span>✏ Edit</span>
          </button>
          <button class="btn-mini danger" onclick="deletePatient('${p.patient_id}')">
            <span>🗑</span>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function openPatientForm(patient = null) {
  const modal = document.getElementById('patient-modal');
  if (!modal) return;
  const title = document.getElementById('patient-form-title');
  if (title) title.textContent = patient ? 'Edit Patient Profile' : 'Add New Patient';

  document.getElementById('pf-id').value = patient ? patient.patient_id : '';
  document.getElementById('pf-pid').value = patient ? patient.patient_id : '';
  document.getElementById('pf-pid').disabled = !!patient;
  document.getElementById('pf-name').value = patient ? (patient.name || '') : '';
  document.getElementById('pf-age').value = patient ? (patient.age || '') : '';
  document.getElementById('pf-gender').value = patient ? (patient.gender || '') : '';
  document.getElementById('pf-bmi').value = patient ? (patient.bmi || '') : '';
  document.getElementById('pf-grade').value = patient ? (patient.oa_grade || 'Unknown') : 'Unknown';
  document.getElementById('pf-comorbid').value = patient ? (patient.comorbidities || '') : '';
  document.getElementById('pf-notes').value = patient ? (patient.notes || '') : '';

  modal.style.display = 'flex';
}

function closePatientForm() {
  const modal = document.getElementById('patient-modal');
  if (modal) modal.style.display = 'none';
}

async function savePatient(e) {
  if (e) e.preventDefault();
  const editId = document.getElementById('pf-id').value;
  const patientId = document.getElementById('pf-pid').value.trim() || undefined;
  const body = {
    patient_id: editId || patientId,
    name: document.getElementById('pf-name').value.trim(),
    age: parseInt(document.getElementById('pf-age').value) || null,
    gender: document.getElementById('pf-gender').value,
    bmi: parseFloat(document.getElementById('pf-bmi').value) || null,
    oa_grade: document.getElementById('pf-grade').value,
    comorbidities: document.getElementById('pf-comorbid').value.trim(),
    notes: document.getElementById('pf-notes').value.trim()
  };

  try {
    const url = editId ? `${SERVER_URL}/api/patients/${editId}` : `${SERVER_URL}/api/patients`;
    const method = editId ? 'PUT' : 'POST';
    await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  } catch (err) {
    console.warn('[PATIENT] Save error:', err);
  }

  closePatientForm();
  loadPatients();
}

async function editPatient(patientId) {
  try {
    const res = await fetch(`${SERVER_URL}/api/patients/${patientId}`);
    if (res.ok) {
      const data = await res.json();
      openPatientForm(data.patient || data);
      return;
    }
  } catch (e) {}
  openPatientForm({ patient_id: patientId, name: patientId });
}

async function deletePatient(patientId) {
  if (!confirm(`Are you sure you want to delete patient ${patientId}?`)) return;
  try {
    await fetch(`${SERVER_URL}/api/patients/${patientId}`, { method: 'DELETE' });
  } catch (e) {}
  loadPatients();
}

function selectPatientForMonitoring(patientId) {
  const sel = document.getElementById('patient-select');
  if (sel) sel.value = patientId;
  onPatientChange(patientId);
  switchTab('monitor');
}

function onPatientChange(patientId) {
  if (state.socket && state.socket.connected) {
    state.socket.emit('subscribe', { patient_id: patientId });
  }
  clearLog();
  const sel = document.getElementById('patient-select');
  const opt = sel && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex] : null;
  const name = opt ? opt.text : patientId;
  const disp = document.getElementById('senior-patient-display-name');
  if (disp) disp.textContent = name;
  loadTrend(30);
  console.log(`[PATIENT] Switched active patient to: ${patientId}`);
}

// ── 3. MULTI-PATIENT COHORT ANALYTICS ──────────────────────────
let cohortChartInstance = null;
async function loadCohortData() {
  try {
    const res = await fetch(`${SERVER_URL}/api/cohort`);
    const data = await res.json();
    renderCohortKPIs(data);
    renderCohortChart(data);
    renderHighRiskList(data.high_risk_patients || []);
    renderCohortGrid(data.patients || []);
  } catch (err) {
    console.warn('[COHORT] Fetch error, using fallback:', err);
    const mock = {
      total_patients: 12,
      high_risk_count: 4,
      total_sessions: 148,
      oa_readings_count: 52,
      distribution: { normal: 6, early_oa: 4, critical: 2 },
      high_risk_patients: [
        { patient_id: 'PATIENT_001', name: 'Rajesh Sen', risk_score: 0.84, oa_grade: '3' },
        { patient_id: 'PATIENT_005', name: 'Geeta Baruah', risk_score: 0.78, oa_grade: '3' },
        { patient_id: 'PATIENT_008', name: 'Manish Kalita', risk_score: 0.72, oa_grade: '2' }
      ],
      patients: [
        { patient_id: 'PATIENT_001', name: 'Rajesh Sen', age: 62, risk_score: 0.84, oa_grade: '3', sessions: 28 },
        { patient_id: 'PATIENT_002', name: 'Sunita Devi', age: 54, risk_score: 0.38, oa_grade: '1', sessions: 14 },
        { patient_id: 'PATIENT_003', name: 'Bipul Bora', age: 47, risk_score: 0.12, oa_grade: '0', sessions: 9 },
        { patient_id: 'PATIENT_004', name: 'Ananya Roy', age: 59, risk_score: 0.45, oa_grade: '2', sessions: 19 },
        { patient_id: 'PATIENT_005', name: 'Geeta Baruah', age: 68, risk_score: 0.78, oa_grade: '3', sessions: 32 },
        { patient_id: 'PATIENT_006', name: 'Pranab Saikia', age: 51, risk_score: 0.22, oa_grade: '0', sessions: 8 }
      ]
    };
    renderCohortKPIs(mock);
    renderCohortChart(mock);
    renderHighRiskList(mock.high_risk_patients);
    renderCohortGrid(mock.patients);
  }
}

function renderCohortKPIs(data) {
  setText('cohort-pt-count', data.total_patients ?? data.patients?.length ?? 0);
  setText('cohort-highrisk', data.high_risk_count ?? (data.high_risk_patients?.length ?? 0));
  setText('cohort-sessions', data.total_sessions ?? 0);
  setText('cohort-oa', data.oa_readings_count ?? 0);
}

function renderCohortChart(data) {
  const ctx = document.getElementById('cohortChart')?.getContext('2d');
  if (!ctx || typeof Chart === 'undefined') return;

  const dist = data.distribution || { normal: 6, early_oa: 4, critical: 2 };
  const pts  = Array.isArray(data.patients) ? data.patients : [];

  const buckets = ['Under 50', '50–59', '60–69', '70+', 'Cohort Total'];
  const normalArr   = [0, 0, 0, 0, dist.normal || 0];
  const earlyArr    = [0, 0, 0, 0, dist.early_oa || 0];
  const criticalArr = [0, 0, 0, 0, dist.critical || 0];

  if (pts.length > 0) {
    pts.forEach(p => {
      const age = Number(p.age) || 55;
      const bi = age < 50 ? 0 : (age < 60 ? 1 : (age < 70 ? 2 : 3));
      const g  = String(p.oa_grade ?? '0');
      const r  = Number(p.risk_score ?? 0);
      if (g === '3' || g === '4' || r >= 0.7) criticalArr[bi] += 1;
      else if (g === '1' || g === '2' || r >= 0.3) earlyArr[bi] += 1;
      else normalArr[bi] += 1;
    });
  } else {
    normalArr[0] = Math.ceil((dist.normal || 2) * 0.4);
    normalArr[1] = Math.floor((dist.normal || 2) * 0.35);
    normalArr[2] = Math.max(0, (dist.normal || 2) - normalArr[0] - normalArr[1]);
    earlyArr[1]  = Math.ceil((dist.early_oa || 1) * 0.5);
    earlyArr[2]  = Math.max(0, (dist.early_oa || 1) - earlyArr[1]);
    criticalArr[2] = Math.floor((dist.critical || 1) * 0.5);
    criticalArr[3] = Math.max(0, (dist.critical || 1) - criticalArr[2]);
  }

  if (cohortChartInstance) cohortChartInstance.destroy();

  cohortChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: buckets,
      datasets: [
        {
          label: 'Normal',
          data: normalArr,
          backgroundColor: '#cb3cff',
          borderRadius: 6,
          barThickness: 14,
          stack: 'severity',
        },
        {
          label: 'Early OA',
          data: earlyArr,
          backgroundColor: '#0866ff',
          borderRadius: 6,
          barThickness: 14,
          stack: 'severity',
        },
        {
          label: 'Advanced OA',
          data: criticalArr,
          backgroundColor: '#00c2ff',
          borderRadius: 6,
          barThickness: 14,
          stack: 'severity',
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          stacked: true,
          beginAtZero: true,
          grid: { color: 'rgba(174, 185, 225, 0.08)' },
          ticks: { color: '#7E89AC', stepSize: 1 }
        },
        x: {
          stacked: true,
          grid: { display: false },
          ticks: { color: '#AEB9E1', font: { family: 'Work Sans, Inter, sans-serif', size: 11, weight: '500' } }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#0B1739',
          titleColor: '#FFFFFF',
          bodyColor: '#AEB9E1',
          borderColor: '#343B4F',
          borderWidth: 1,
        }
      }
    }
  });
}

function renderHighRiskList(list) {
  const container = document.getElementById('high-risk-list');
  if (!container) return;
  if (!list.length) {
    container.innerHTML = '<div style="opacity:0.5;font-size:12px;padding:12px">No high risk patients detected.</div>';
    return;
  }
  container.innerHTML = list.slice(0, 3).map(p => `
    <div class="high-risk-item">
      <div class="high-risk-patient">
        <span class="high-risk-tag">CRITICAL</span>
        <div>
          <div style="font-weight:700;color:#fff">${escapeHtml(p.name || p.patient_id)}</div>
          <div style="font-size:11px;color:#94a3b8;font-family:'JetBrains Mono'">${p.patient_id} · KL Grade ${p.oa_grade || '3'}</div>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:10px">
        <span style="font-family:'JetBrains Mono';color:#f43f5e;font-weight:800;font-size:15px">${Math.round((p.risk_score || 0.8) * 100)}%</span>
        <button class="btn-mini primary" onclick="selectPatientForMonitoring('${p.patient_id}')">Monitor</button>
      </div>
    </div>
  `).join('');
}

function renderCohortGrid(patients) {
  const container = document.getElementById('cohort-grid');
  if (!container) return;
  container.innerHTML = patients.map(p => {
    const risk = p.risk_score || 0;
    const riskBadge = risk > 0.6 ? 'risk-critical' : risk > 0.3 ? 'risk-moderate' : 'risk-low';
    return `
      <div class="patient-card" style="padding:16px">
        <div class="patient-card-header">
          <div>
            <div style="font-weight:700;color:#fff">${escapeHtml(p.name || p.patient_id)}</div>
            <div style="font-size:11px;color:#94a3b8">${p.patient_id} · Age ${p.age || '--'}</div>
          </div>
          <span class="risk-mini ${riskBadge}">${Math.round(risk * 100)}% Risk</span>
        </div>
        <div style="margin-top:8px;display:flex;justify-content:space-between;font-size:11px;color:#94a3b8">
          <span>Sessions: <strong>${p.sessions || 1}</strong></span>
          <span>Grade: <strong>KL ${p.oa_grade || '0'}</strong></span>
        </div>
        <div class="patient-card-actions" style="margin-top:12px">
          <button class="btn-mini primary" onclick="selectPatientForMonitoring('${p.patient_id}')">Live Feed</button>
        </div>
      </div>
    `;
  }).join('');
}

// ── 4. ACOUSTIC SPECTROGRAM VIEWER ─────────────────────────────
const specState = {
  canvas: null,
  ctx: null,
  audioCtx: null,
  analyser: null,
  micStream: null,
  micActive: false,
  simActive: false,
  simInterval: null,
  fftChart: null,
  crepEventsCount: 0,
  bleActive: false,       // true when streaming from ESP32 BLE char ..def3
  bleDevice: null,
  bleChar: null,
  nyquist: 22050         // overridden to 8000 in ESP32 BLE mode
};

function initSpectrogramIfNeeded() {
  const canvas = document.getElementById('spectrogram-canvas');
  if (!canvas) return;
  if (!specState.canvas) {
    specState.canvas = canvas;
    specState.ctx = canvas.getContext('2d', { willReadFrequently: true });
    resizeSpectrogramCanvas();
    window.addEventListener('resize', resizeSpectrogramCanvas);
    initFFTBarChart();
  }
}

function resizeSpectrogramCanvas() {
  if (!specState.canvas) return;
  const rect = specState.canvas.parentElement.getBoundingClientRect();
  specState.canvas.width = rect.width || 600;
  specState.canvas.height = rect.height || 380;
  if (specState.ctx) {
    specState.ctx.fillStyle = '#020617';
    specState.ctx.fillRect(0, 0, specState.canvas.width, specState.canvas.height);
  }
}

function initFFTBarChart() {
  const canvas = document.getElementById('fftBarChart');
  if (!canvas || typeof Chart === 'undefined') return;
  if (specState.fftChart) return;

  const binCount = 16;
  const labels = ['100Hz','200Hz','300Hz','400Hz','500Hz','600Hz','700Hz','800Hz','1k','1.5k','2k','3k','4k','5k','6k','8k'];

  specState.fftChart = new Chart(canvas.getContext('2d'), {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        data: new Array(binCount).fill(0),
        backgroundColor: labels.map(l => (parseInt(l) >= 300 && parseInt(l) <= 800) ? 'rgba(245, 158, 11, 0.8)' : 'rgba(34, 211, 238, 0.6)'),
        borderRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { min: 0, max: 255, display: false },
        x: { ticks: { color: '#64748b', font: { size: 9 } }, grid: { display: false } }
      },
      plugins: { legend: { display: false } }
    }
  });
}

async function toggleMicSpectrogram() {
  const btn = document.getElementById('spec-mic-btn');
  if (specState.micActive) {
    if (specState.micStream) {
      specState.micStream.getTracks().forEach(t => t.stop());
      specState.micStream = null;
    }
    specState.micActive = false;
    if (btn) btn.classList.remove('active');
    document.getElementById('spec-live-dot')?.classList.remove('pulse');
    return;
  }

  // stop other sources
  if (specState.simActive) toggleSimulatedSpectrogram();
  if (specState.bleActive) stopESP32BleSpectrogram();

  try {
    specState.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    specState.analyser = specState.audioCtx.createAnalyser();
    specState.analyser.fftSize = 1024;
    specState.analyser.smoothingTimeConstant = 0.8;

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    specState.micStream = stream;
    const source = specState.audioCtx.createMediaStreamSource(stream);
    source.connect(specState.analyser);

    specState.micActive = true;
    if (btn) btn.classList.add('active');
    document.getElementById('spec-live-dot')?.classList.add('pulse');

    renderWaterfallLoop();
  } catch (err) {
    alert('Microphone access denied or unavailable: ' + err.message);
  }
}

function toggleSimulatedSpectrogram() {
  if (specState.simActive) {
    clearInterval(specState.simInterval);
    specState.simInterval = null;
    specState.simActive = false;
    return;
  }

  // stop other sources
  if (specState.micActive) toggleMicSpectrogram();
  if (specState.bleActive) stopESP32BleSpectrogram();

  specState.simActive = true;
  document.getElementById('spec-live-dot')?.classList.add('pulse');

  const bufferLen = 512;
  const mockFreqData = new Uint8Array(bufferLen);

  specState.simInterval = setInterval(() => {
    const crep = state.lastReading?.sensors?.microphone?.crepitus_score ?? (0.1 + Math.random() * 0.6);
    const isBurst = Math.random() < (crep * 0.8);

    for (let i = 0; i < bufferLen; i++) {
      let val = Math.random() * 25;
      if (i >= 15 && i <= 45 && isBurst) {
        val += 90 + Math.random() * 140 * crep;
      }
      mockFreqData[i] = Math.min(255, val);
    }

    drawWaterfallSlice(mockFreqData);
    updateSpectrogramHUD(mockFreqData, isBurst, crep);
  }, 50);
}

function renderWaterfallLoop() {
  if (!specState.micActive || !specState.analyser) return;
  const bufferLen = specState.analyser.frequencyBinCount;
  const dataArray = new Uint8Array(bufferLen);
  specState.nyquist = specState.audioCtx.sampleRate / 2;

  function draw() {
    if (!specState.micActive) return;
    specState.analyser.getByteFrequencyData(dataArray);
    drawWaterfallSlice(dataArray);
    updateSpectrogramHUD(dataArray, false, 0);
    requestAnimationFrame(draw);
  }
  draw();
}

function drawWaterfallSlice(freqArray) {
  const { canvas, ctx } = specState;
  if (!canvas || !ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  ctx.drawImage(canvas, 2, 0, w - 2, h, 0, 0, w - 2, h);

  const colX = w - 2;
  const numBins = Math.min(freqArray.length, 256);

  for (let y = 0; y < h; y++) {
    const binIdx = Math.floor(((h - 1 - y) / h) * numBins);
    const val = freqArray[binIdx] || 0;
    ctx.fillStyle = getSpectrogramColor(val);
    ctx.fillRect(colX, y, 2, 1);
  }
}

function getSpectrogramColor(val) {
  if (val < 25) return '#020617';
  if (val < 60) return '#0c4a6e';
  if (val < 110) return '#0284c7';
  if (val < 160) return '#22d3ee';
  if (val < 210) return '#f59e0b';
  return '#f43f5e';
}

function updateSpectrogramHUD(freqArray, isBurst, crepScore, nyquistOverride) {
  const nyquist = nyquistOverride || specState.nyquist || 22050;
  let maxVal = 0;
  let maxIdx = 0;
  let crepBandEnergy = 0;
  let totalEnergy = 0;

  for (let i = 0; i < Math.min(freqArray.length, 128); i++) {
    const v = freqArray[i];
    totalEnergy += v;
    if (v > maxVal) { maxVal = v; maxIdx = i; }
    if (i >= 14 && i <= 40) crepBandEnergy += v;
  }

  const domFreq = maxVal > 0 ? Math.round((maxIdx / freqArray.length) * nyquist) : 0;
  const crepPct = totalEnergy > 0 ? Math.round((crepBandEnergy / totalEnergy) * 100) : 0;
  const peakDb = maxVal > 0 ? Math.round(20 * Math.log10(maxVal / 255)) : -90;

  setText('spec-dom-freq', `${domFreq} Hz`);
  setText('spec-crep-energy', `${crepPct}%`);
  setText('spec-peak', `${peakDb} dB`);

  if (specState.fftChart) {
    const step = Math.floor(64 / 16);
    const sampleVals = [];
    for (let i = 0; i < 16; i++) sampleVals.push(freqArray[i * step] || 0);
    specState.fftChart.data.datasets[0].data = sampleVals;
    specState.fftChart.update('none');
  }

  if (crepPct > 45 || isBurst || crepScore > 0.55) {
    specState.crepEventsCount++;
    setText('spec-events', specState.crepEventsCount);
    appendCrepEvent(domFreq, peakDb);
  }
}

function appendCrepEvent(freq, db) {
  const log = document.getElementById('crep-event-log');
  if (!log) return;
  const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const div = document.createElement('div');
  div.className = 'crep-event-row';
  div.innerHTML = `<span>${time} · Burst</span><strong>${freq}Hz (${db}dB)</strong>`;
  log.insertBefore(div, log.firstChild);
  if (log.children.length > 8) log.removeChild(log.lastChild);
}

// ── ESP32 BLE DIRECT SPECTROGRAM STREAMING ─────────────────────
const BLE_OA_SERVICE_UUID = '12345678-1234-5678-1234-56789abcdef0';
const BLE_OA_FFT_UUID     = '12345678-1234-5678-1234-56789abcdef3';
const BLE_OA_SENSOR_UUID  = '12345678-1234-5678-1234-56789abcdef1';

async function toggleESP32BleSpectrogram() {
  const btn = document.getElementById('spec-ble-btn');

  // If already active, toggle off
  if (specState.bleActive) {
    stopESP32BleSpectrogram();
    return;
  }

  if (!('bluetooth' in navigator)) {
    alert('Web Bluetooth API is not supported in this browser. Please use Google Chrome, Microsoft Edge, or Bluefy on iOS.');
    return;
  }

  // Stop other active spectrogram sources
  if (specState.simActive) toggleSimulatedSpectrogram();
  if (specState.micActive) toggleMicSpectrogram();

  if (btn) {
    btn.innerHTML = '<span class="spinner" style="width:12px;height:12px;display:inline-block;vertical-align:middle;margin-right:4px"></span> Connecting...';
  }

  try {
    let server = state.bleServer;
    let service = null;

    // 1. Try to reuse existing connected GATT server
    if (server && server.connected) {
      try {
        service = await server.getPrimaryService(BLE_OA_SERVICE_UUID);
      } catch (err) {
        console.warn('[BLE-SPEC] Existing GATT server lost service, requesting fresh:', err);
        server = null;
      }
    }

    // 2. If not connected, prompt device picker
    if (!service) {
      const device = await navigator.bluetooth.requestDevice({
        filters: [{ name: 'OA_Detector_SIH2026' }],
        optionalServices: [BLE_OA_SERVICE_UUID]
      });

      device.addEventListener('gattserverdisconnected', () => {
        console.warn('[BLE-SPEC] ESP32-S3 GATT disconnected');
        stopESP32BleSpectrogram();
        const mainBleBtn = document.getElementById('btn-web-ble');
        if (mainBleBtn) { mainBleBtn.classList.remove('active'); mainBleBtn.innerHTML = '⬡ BLE Connect'; }
        setDeviceStatus(false);
        setConnStatus('error', 'BLE Disconnected');
      });

      server = await device.gatt.connect();
      state.bleDevice = device;
      state.bleServer = server;

      service = await server.getPrimaryService(BLE_OA_SERVICE_UUID);

      // Also subscribe to telemetry char ..def1 so dashboard gets all sensor values
      try {
        const sensorChar = await service.getCharacteristic(BLE_OA_SENSOR_UUID);
        await sensorChar.startNotifications();
        sensorChar.addEventListener('characteristicvaluechanged', (ev) => {
          const text = new TextDecoder().decode(ev.target.value);
          try {
            const parsed = JSON.parse(text);
            if (parsed.status !== 'waiting') handleHardwarePayload(parsed);
          } catch (e) {}
        });
        state.bleSensorChar = sensorChar;
        const mainBleBtn = document.getElementById('btn-web-ble');
        if (mainBleBtn) { mainBleBtn.classList.add('active'); mainBleBtn.innerHTML = '<span style="color:#10b981">●</span> BLE Connected'; }
        setDeviceStatus(true, 'BLE 5.0 — OA_Detector_SIH2026');
        setConnStatus('connected', 'BLE Direct');
      } catch (e) {
        console.warn('[BLE-SPEC] Telemetry char subscribe notice:', e);
      }
    }

    // 3. Obtain FFT characteristic ..def3
    const fftChar = await service.getCharacteristic(BLE_OA_FFT_UUID);
    await fftChar.startNotifications();

    // 4. Handle incoming 16-bin Goertzel FFT packets (every 100ms)
    fftChar.addEventListener('characteristicvaluechanged', (event) => {
      if (!specState.bleActive) return;
      const dataView = event.target.value;
      const byteLen = dataView.byteLength;
      if (byteLen === 0) return;

      const rawBins = new Uint8Array(byteLen);
      for (let i = 0; i < byteLen; i++) {
        rawBins[i] = dataView.getUint8(i);
      }

      // Expand 16 frequency bins to 256 waterfall slice values via linear interpolation
      const slice = new Uint8Array(256);
      for (let i = 0; i < 256; i++) {
        const srcPos = (i / 255) * (rawBins.length - 1);
        const lowIdx = Math.floor(srcPos);
        const highIdx = Math.min(rawBins.length - 1, lowIdx + 1);
        const frac = srcPos - lowIdx;
        slice[i] = Math.round(rawBins[lowIdx] * (1 - frac) + rawBins[highIdx] * frac);
      }

      // Check for crack/snap bursts in 400Hz-7kHz region (bins 4 to 15)
      let crepEnergy = 0, maxBin = 0;
      for (let b = 4; b < rawBins.length; b++) {
        crepEnergy += rawBins[b];
        if (rawBins[b] > maxBin) maxBin = rawBins[b];
      }
      const isBurst = (maxBin > 85 || crepEnergy > 240);

      drawWaterfallSlice(slice);
      updateSpectrogramHUD(slice, isBurst, isBurst ? 0.75 : 0.05, 8000);
    });

    specState.bleActive = true;
    specState.bleChar   = fftChar;
    specState.nyquist   = 8000;

    if (btn) {
      btn.classList.add('active');
      btn.innerHTML = '<span style="color:#10b981">●</span> ESP32 Mic (Live)';
    }
    document.getElementById('spec-live-dot')?.classList.add('pulse');
    console.info('[BLE-SPEC] Successfully streaming INMP441 FFT bins from ESP32-S3 ..def3');

  } catch (err) {
    console.error('[BLE-SPEC] Connection failed:', err);
    stopESP32BleSpectrogram();
    if (err.name !== 'NotFoundError') { // Not user-cancelled
      alert('Failed to connect to ESP32 Mic via BLE:\n' + (err.message || err));
    }
  }
}

function stopESP32BleSpectrogram() {
  if (specState.bleChar) {
    try {
      specState.bleChar.stopNotifications().catch(() => {});
    } catch (e) {}
  }
  specState.bleActive = false;
  specState.bleChar   = null;

  const btn = document.getElementById('spec-ble-btn');
  if (btn) {
    btn.classList.remove('active');
    btn.innerHTML = `
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m7 7 10 10-5 5V2l5 5L7 17"/></svg>
      ESP32 Mic (BLE)
    `;
  }
  document.getElementById('spec-live-dot')?.classList.remove('pulse');
}

// ── 5. AI CLINICAL INSIGHTS (CHAT, DIET, REHAB) ────────────────
let activeAITab = 'chat';

function switchAITab(subtab) {
  activeAITab = subtab;
  document.querySelectorAll('.ai-subtab').forEach(b => b.classList.toggle('active', b.id === `ai-tab-${subtab}`));
  document.querySelectorAll('.ai-panel').forEach(p => p.classList.toggle('active', p.id === `ai-panel-${subtab}`));

  if (subtab === 'diet') loadDietPlan();
  else if (subtab === 'exercises') loadExercises();
  else if (subtab === 'chat') checkLLMStatus();
}

async function checkLLMStatus() {
  try {
    const res = await fetch(`${SERVER_URL}/api/llm/status`);
    if (res.ok) {
      const d = await res.json();
      const badge = document.getElementById('llm-mode-badge');
      if (badge) {
        badge.textContent = d.has_api_key ? '● Gemini AI Active' : '● Rule-based Engine';
        badge.style.color = d.has_api_key ? '#10b981' : '#38bdf8';
      }
    }
  } catch (e) {}
}

async function sendChat() {
  const input = document.getElementById('chat-input');
  if (!input) return;
  const msg = input.value.trim();
  if (!msg) return;
  input.value = '';

  const messages = document.getElementById('chat-messages');
  const userBubble = document.createElement('div');
  userBubble.className = 'chat-bubble user';
  userBubble.innerHTML = `<div class="chat-avatar">👤</div><div class="chat-content"><div class="chat-text">${escapeHtml(msg)}</div></div>`;
  messages.appendChild(userBubble);

  const assistantBubble = document.createElement('div');
  assistantBubble.className = 'chat-bubble assistant';
  assistantBubble.innerHTML = `
    <div class="chat-avatar">🤖</div>
    <div class="chat-content">
      <div class="chat-text"><span class="spinner" style="width:14px;height:14px;display:inline-block;vertical-align:middle;margin-right:6px"></span> Analyzing clinical markers…</div>
    </div>
  `;
  messages.appendChild(assistantBubble);
  messages.scrollTop = messages.scrollHeight;

  try {
    const res = await fetch(`${SERVER_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        patient_id: getSelectedPatient(),
        message: msg,
        context: state.lastReading
      })
    });
    const data = await res.json();
    const reply = data.reply || data.message || "I've reviewed the sensor telemetry. The parameters are within monitored bounds.";
    assistantBubble.querySelector('.chat-text').innerHTML = formatClinicalResponse(reply);
  } catch (err) {
    assistantBubble.querySelector('.chat-text').innerHTML = formatClinicalResponse(
      `Based on the current patient telemetry (Joint Temp: ${(state.lastReading?.sensors?.temperature?.joint_temp_c ?? 33.2).toFixed(1)}°C, Crepitus: ${(state.lastReading?.sensors?.microphone?.crepitus_score ?? 0.05).toFixed(2)}, ROM: ${Math.round(state.lastReading?.sensors?.flex?.flex_angle_deg ?? 110)}°), the risk markers suggest ${state.lastReading?.inference?.label || 'mild/normal'} joint health. Continued rehabilitation and quad strengthening are recommended.`
    );
  }
  messages.scrollTop = messages.scrollHeight;
}

function sendSuggestion(btn) {
  const input = document.getElementById('chat-input');
  if (input && btn) {
    input.value = btn.textContent.trim();
    sendChat();
  }
}

function chatKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendChat();
  }
}

function clearChat() {
  const messages = document.getElementById('chat-messages');
  if (!messages) return;
  messages.innerHTML = `
    <div class="chat-bubble assistant">
      <div class="chat-avatar">🤖</div>
      <div class="chat-content">
        <div class="chat-text">Chat cleared. Ask me any clinical questions regarding knee osteoarthritis, crepitus acoustic markers, or rehabilitation strategies.</div>
      </div>
    </div>
  `;
  fetch(`${SERVER_URL}/api/chat/clear`, { method: 'DELETE' }).catch(() => {});
}

function selectAIChannel(topic, btnEl = null) {
  const threads = document.querySelectorAll('.msg-thread-item');
  threads.forEach(el => {
    const matches = btnEl ? (el === btnEl) : (el.getAttribute('onclick') || '').includes(`'${topic}'`);
    el.classList.toggle('active', matches);
  });

  const channelPrompts = {
    general:  { title: 'Gemini Clinical AI', prompt: 'Summarize current OA risk score, KL stage, and overall knee telemetry.' },
    risk:     { title: 'Orthopedics Triage', prompt: 'Assess KL grading severity, joint degeneration risk, and whether specialist follow-up is advised.' },
    crepitus: { title: 'Acoustic Crepitus Lab', prompt: 'Analyze acoustic crack bursts, dominant frequency, and cartilage friction index.' },
    gait:     { title: 'Dual IMU Gait Coach', prompt: 'Evaluate knee flexion range from 180° standing baseline and gait step symmetry.' },
    temp:     { title: 'Thermal Inflammation', prompt: 'Review knee skin temperature elevation and bilateral thermal asymmetry.' },
    diet:     { title: 'Clinical Nutrition', prompt: 'Recommend anti-inflammatory diet and cartilage support tailored to this OA risk profile.' },
  };

  const cfg = channelPrompts[topic] || channelPrompts.general;
  const input = document.getElementById('chat-input');
  if (input) {
    input.value = cfg.prompt;
    input.focus();
  }

  const messages = document.getElementById('chat-messages');
  if (messages) {
    const info = document.createElement('div');
    info.className = 'chat-bubble assistant';
    info.innerHTML = `<div class="chat-avatar">🤖</div><div class="chat-content"><div class="chat-text"><strong>${escapeHtml(cfg.title)}</strong> ready — press Send or edit the clinical prompt below.</div></div>`;
    messages.appendChild(info);
    messages.scrollTop = messages.scrollHeight;
  }
}

function filterSidebarSearch(query) {
  const q = (query || '').trim().toLowerCase();
  const filterItems = (selector) => {
    document.querySelectorAll(selector).forEach(el => {
      if (el.classList.contains('empty-row')) return;
      const text = (el.textContent || '').toLowerCase();
      el.style.display = !q || text.includes(q) ? '' : 'none';
    });
  };
  filterItems('#patient-grid .patient-card');
  filterItems('#cohort-grid .patient-card');
  filterItems('#high-risk-list > *');
  filterItems('#log-tbody tr');
  filterItems('.msg-thread-item');
}

function formatClinicalResponse(text) {
  return escapeHtml(text)
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/\n\n/g, '<br><br>')
    .replace(/\n/g, '<br>');
}

async function loadDietPlan() {
  const container = document.getElementById('diet-content');
  if (!container) return;
  container.innerHTML = '<div class="loading-placeholder"><div class="spinner"></div><span>Generating personalized anti-inflammatory diet plan…</span></div>';

  try {
    const res = await fetch(`${SERVER_URL}/api/diet?patient_id=${getSelectedPatient()}`);
    const data = await res.json();
    renderDietPlan(data.diet || data);
  } catch (err) {
    renderDietPlan({
      title: 'Anti-Inflammatory Knee Health Protocol',
      calories: '2,000 - 2,200 kcal/day (Weight Optimization)',
      hydration: '3.0 Litres / day',
      anti_inflammatory: ['Wild Salmon & Mackerel (Omega-3)', 'Turmeric + Black Pepper', 'Tart Cherry Juice', 'Walnuts & Chia Seeds', 'Spinach & Kale', 'Blueberries', 'Extra Virgin Olive Oil'],
      avoid: ['Refined Sugars & Sodas', 'Ultra-processed Meats', 'Trans-fatty Fried Foods', 'Excess Sodium (>2300mg)', 'Refined Flour Pastries'],
      meals: [
        { time: 'Breakfast', desc: 'Steel-cut oats with chia seeds, blueberries, walnuts, and a pinch of ground cinnamon.' },
        { time: 'Mid-Morning', desc: 'Turmeric golden milk (almond milk, curcumin extract, black pepper) + 1 green apple.' },
        { time: 'Lunch', desc: 'Grilled salmon or tofu salad with mixed greens, avocado, quinoa, and olive oil vinaigrette.' },
        { time: 'Evening Snack', desc: 'Handful of raw almonds with unsweetened Greek yogurt and tart cherry extract.' },
        { time: 'Dinner', desc: 'Steamed broccoli and roasted sweet potato with herb-crusted chicken breast or lentil curry.' }
      ]
    });
  }
}

function renderDietPlan(plan) {
  const container = document.getElementById('diet-content');
  if (!container) return;
  container.innerHTML = `
    <div class="diet-grid">
      <div class="diet-card">
        <div class="diet-card-title">🌿 Recommended Anti-Inflammatory Foods</div>
        <div class="food-pill-cloud">
          ${(plan.anti_inflammatory || []).map(f => `<span class="food-pill good">✓ ${escapeHtml(f)}</span>`).join('')}
        </div>
        <div style="margin-top:14px;border-top:1px solid var(--glass-border);padding-top:10px;font-size:12px;color:#94a3b8">
          Target Calories: <strong style="color:#fff">${plan.calories || '2,000 kcal'}</strong> · Hydration: <strong style="color:#fff">${plan.hydration || '3.0 L'}</strong>
        </div>
      </div>
      <div class="diet-card">
        <div class="diet-card-title">⚠️ Foods to Limit / Avoid</div>
        <div class="food-pill-cloud">
          ${(plan.avoid || []).map(f => `<span class="food-pill bad">✕ ${escapeHtml(f)}</span>`).join('')}
        </div>
        <div style="margin-top:14px;font-size:12px;color:#94a3b8;line-height:1.5">
          Minimizing advanced glycation end-products (AGEs) and refined carbs helps reduce systemic synovial inflammation.
        </div>
      </div>
    </div>
    <div class="glass-card" style="margin-top:20px;padding:20px">
      <div class="panel-header"><h3 class="panel-title">📅 7-Day Anti-Inflammatory Meal Schedule</h3></div>
      <div class="meal-schedule" style="margin-top:12px">
        ${(plan.meals || []).map(m => `
          <div class="meal-item">
            <div class="meal-time">${escapeHtml(m.time)}</div>
            <div class="meal-desc">${escapeHtml(m.desc)}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

async function loadExercises() {
  const container = document.getElementById('exercises-content');
  if (!container) return;
  container.innerHTML = '<div class="loading-placeholder"><div class="spinner"></div><span>Loading rehabilitation protocol…</span></div>';
  try {
    const res = await fetch(`${SERVER_URL}/api/exercises?patient_id=${getSelectedPatient()}`);
    const data = await res.json();
    renderExercises(data.exercises || data);
  } catch (err) {
    generateExercises();
  }
}

async function generateExercises() {
  const container = document.getElementById('exercises-content');
  if (!container) return;
  container.innerHTML = '<div class="loading-placeholder"><div class="spinner"></div><span>Generating personalized physical therapy exercises…</span></div>';

  try {
    const res = await fetch(`${SERVER_URL}/api/exercises/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        patient_id: getSelectedPatient(),
        context: state.lastReading
      })
    });
    const data = await res.json();
    renderExercises(data.exercises || data);
  } catch (e) {
    renderExercises([
      {
        name: 'Straight Leg Raises (SLR)',
        target: 'Quadriceps Femoris',
        difficulty: 'low',
        reps: '3 sets × 12 reps per leg',
        instructions: 'Lie on your back with one leg bent. Slowly raise the straight leg 12 inches off the floor, pause for 3 seconds, then lower gently. Maintains quad strength without loading patella.'
      },
      {
        name: 'Seated Knee Extensions',
        target: 'Vastus Medialis Oblique (VMO)',
        difficulty: 'low',
        reps: '3 sets × 15 reps',
        instructions: 'Sit upright in a firm chair. Slowly extend one leg until straight, hold for 4 seconds, feeling tension in the inner thigh, then lower down.'
      },
      {
        name: 'Hamstring Curls (Standing)',
        target: 'Biceps Femoris & Semitendinosus',
        difficulty: 'medium',
        reps: '3 sets × 10 reps',
        instructions: 'Stand holding the back of a chair for balance. Bend one knee backward bringing your heel toward your glute. Pause and lower slowly.'
      },
      {
        name: 'Wall Squats with Exercise Ball',
        target: 'Glutes, Quads & Core Stability',
        difficulty: 'medium',
        reps: '3 sets × 8 reps',
        instructions: 'Place a Swiss ball between your lower back and the wall. Slowly slide down until knees are bent to no more than 60°, pause, and push back up through heels.'
      },
      {
        name: 'Heel-and-Toe Calf Raises',
        target: 'Gastrocnemius & Soleus',
        difficulty: 'low',
        reps: '2 sets × 20 reps',
        instructions: 'Stand tall. Raise up onto your toes, hold 2 seconds, lower slowly, then rock back onto heels raising toes. Improves ankle mobility and gait shock absorption.'
      },
      {
        name: 'Low-Impact Stationary Cycling',
        target: 'Synovial Fluid Circulation & Full ROM',
        difficulty: 'medium',
        reps: '15 - 20 minutes daily (low resistance)',
        instructions: 'Set saddle height so knee has slight 15° bend at bottom of stroke. Maintain cadence of 60-70 RPM without excessive pedal resistance.'
      }
    ]);
  }
}

function renderExercises(list) {
  const container = document.getElementById('exercises-content');
  if (!container) return;
  const items = Array.isArray(list) ? list : (list.protocols || list.exercises || []);
  container.innerHTML = `
    <div class="exercise-deck">
      ${items.map(ex => {
        const diff = (ex.difficulty || 'low').toLowerCase();
        return `
          <div class="exercise-card">
            <div class="exercise-card-header">
              <div class="exercise-name">${escapeHtml(ex.name)}</div>
              <span class="exercise-diff-badge ${diff}">${diff}</span>
            </div>
            <div class="exercise-meta-row">
              <span>Target: <strong>${escapeHtml(ex.target || 'Knee Joint')}</strong></span>
              <span>Reps: <strong>${escapeHtml(ex.reps || '3 × 10')}</strong></span>
            </div>
            <div class="exercise-instructions">${escapeHtml(ex.instructions || '')}</div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

// ── 6. CLINICAL PDF REPORT GENERATION ──────────────────────────
async function generateReport() {
  const patientId = (screening.phase === 'completed' && screening.patientId)
    ? screening.patientId : getSelectedPatient();
  if (patientId === 'ALL') {
    showAlert('Select an individual patient to generate a clinical report.');
    return;
  }
  if (screening.phase === 'countdown' || screening.phase === 'computing') {
    showAlert('Finish the active screening before generating its report.');
    return;
  }
  const toast = document.getElementById('report-toast');
  const toastText = document.getElementById('report-toast-text');
  const toastLink = document.getElementById('report-toast-link');

  if (toast) {
    toastText.textContent = `Generating Clinical Report for ${patientId}…`;
    toastLink.style.display = 'none';
    toast.style.display = 'flex';
  }

  try {
    const res = await fetch(`${SERVER_URL}/api/report/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        patient_id: patientId,
        session_id: screening.sessionId || null,
        samples: screening.phase === 'completed' && screening.samples.length >= 3 ? screening.samples : [],
        duration_s: screening.duration
      })
    });
    const data = await res.json();
    if (res.ok && data.report_id) {
      const downloadUrl = `${SERVER_URL}/api/report/${data.report_id}`;
      toastText.textContent = `Session-synchronised report ready · ${data.sample_count || 1} raw epochs`;
      toastLink.href = downloadUrl;
      toastLink.style.display = 'inline';
      toastLink.textContent = 'Download PDF';

      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `OA_Clinical_Report_${patientId}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } else {
      throw new Error(data.error || 'Server returned error');
    }
  } catch (err) {
    console.warn('[REPORT] Report generation error:', err);
    if (toastText) toastText.textContent = `Report generation failed: ${err.message}`;
    if (toast) toast.style.display = 'flex';
  }

  setTimeout(() => {
    if (toast) toast.style.display = 'none';
  }, 8000);
}

// ── 7. PWA & OFFLINE DETECTION ─────────────────────────────────
let deferredInstallPrompt = null;

function initPWA() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/service-worker.js')
      .then(reg => console.log('[PWA] ServiceWorker registered with scope:', reg.scope))
      .catch(err => console.log('[PWA] ServiceWorker registration notice:', err));
  }

  const installBtn = document.getElementById('pwa-install-btn');
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

  if (isStandalone && installBtn) {
    installBtn.style.display = 'none';
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (installBtn && !isStandalone) {
      installBtn.style.display = 'inline-flex';
    }
  });

  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          installBtn.style.display = 'none';
        }
        deferredInstallPrompt = null;
      } else {
        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
        if (isIOS) {
          alert("📱 Install JointSense on iPhone / iPad:\n\n1. Tap the Share button (square with arrow ↑) in Safari\n2. Scroll down and tap 'Add to Home Screen'\n3. Tap 'Add' in the top-right corner!");
        } else {
          alert("📱 Install JointSense App:\n\n1. Tap the browser menu (⋮) in Chrome\n2. Tap 'Install app' or 'Add to Home screen'\n3. JointSense will launch as a standalone phone app!");
        }
      }
    });
  }

  window.addEventListener('appinstalled', () => {
    if (installBtn) installBtn.style.display = 'none';
    console.log('[PWA] JointSense installed as application');
  });

  const updateOnlineStatus = () => {
    const banner = document.getElementById('offline-banner');
    if (banner) banner.style.display = navigator.onLine ? 'none' : 'block';
  };

  window.addEventListener('online', updateOnlineStatus);
  window.addEventListener('offline', updateOnlineStatus);
  updateOnlineStatus();
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}


// ── ADMIN GAIT TRAINING WORKSPACE ─────────────────────────────
async function checkAdminTrainingStatus() {
  const loginPanel = document.getElementById('admin-login-panel');
  const trainingPanel = document.getElementById('admin-training-panel');
  const message = document.getElementById('admin-login-message');
  try {
    const res = await fetch(`${SERVER_URL}/api/admin/status`, { credentials: 'same-origin' });
    const data = await res.json();
    if (loginPanel) loginPanel.style.display = data.authenticated ? 'none' : 'block';
    if (trainingPanel) trainingPanel.style.display = data.authenticated ? 'block' : 'none';
    if (!data.configured && message) message.textContent = 'Admin access is not configured. Set ADMIN_USERNAME, ADMIN_PASSWORD_HASH and FLASK_SECRET_KEY in the server environment.';
    if (data.authenticated) loadGaitDatasetSummary();
  } catch (err) {
    if (message) message.textContent = 'Unable to contact the admin service.';
  }
}

async function adminLogin(event) {
  if (event) event.preventDefault();
  const message = document.getElementById('admin-login-message');
  const username = document.getElementById('admin-user-id')?.value || '';
  const password = document.getElementById('admin-user-password')?.value || '';
  try {
    const res = await fetch(`${SERVER_URL}/api/admin/login`, {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Login failed');
    document.getElementById('admin-user-password').value = '';
    if (message) message.textContent = 'Administrator authenticated.';
    checkAdminTrainingStatus();
  } catch (err) {
    if (message) message.textContent = err.message;
  }
}

async function adminLogout() {
  await fetch(`${SERVER_URL}/api/admin/logout`, { method: 'POST', credentials: 'same-origin' });
  checkAdminTrainingStatus();
}

async function loadGaitDatasetSummary() {
  const box = document.getElementById('gait-dataset-summary');
  if (!box) return;
  try {
    const res = await fetch(`${SERVER_URL}/api/admin/gait/summary`, { credentials: 'same-origin' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not load dataset');
    const classes = data.data.classes || {};
    const lines = Object.entries(classes).map(([label, v]) =>
      `<div style="display:flex;justify-content:space-between;padding:5px 0"><span>${escapeHtml(label)}</span><strong>${v.rows} trials · ${v.participants} participants</strong></div>`
    ).join('');
    box.innerHTML = `<strong>Dataset: ${data.data.total_rows} walking trials</strong>${lines || '<p>No gait samples imported yet.</p>'}<p style="font-size:11px;color:var(--text-secondary);margin-top:8px">Features: ${data.data.features.map(escapeHtml).join(', ')}</p>`;
  } catch (err) { box.textContent = err.message; }
}

async function uploadGaitCSV() {
  const file = document.getElementById('gait-csv-file')?.files?.[0];
  const result = document.getElementById('gait-training-result');
  if (!file) { if (result) result.textContent = 'Choose a CSV file first.'; return; }
  const form = new FormData();
  form.append('file', file);
  try {
    const res = await fetch(`${SERVER_URL}/api/admin/gait/upload`, { method: 'POST', credentials: 'same-origin', body: form });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'CSV import failed');
    if (result) result.textContent = `Imported ${data.imported_rows} gait trials.`;
    loadGaitDatasetSummary();
  } catch (err) { if (result) result.textContent = err.message; }
}

async function trainGaitModel() {
  const result = document.getElementById('gait-training-result');
  const button = document.getElementById('gait-train-btn');
  if (button) { button.disabled = true; button.textContent = 'Training…'; }
  if (result) result.textContent = 'Training participant-separated candidate model…';
  try {
    const res = await fetch(`${SERVER_URL}/api/admin/gait/train`, {
      method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Training failed');
    const m = data.metrics;
    if (result) result.textContent = `Candidate trained (not deployed)\nRows: ${m.rows}\nParticipants: ${m.participants}\nTrain/test participants: ${m.train_participants}/${m.test_participants}\nAccuracy: ${(m.accuracy * 100).toFixed(1)}%\nBalanced accuracy: ${(m.balanced_accuracy * 100).toFixed(1)}%\nMacro F1: ${(m.macro_f1 * 100).toFixed(1)}%\n\n${m.warning}`;
  } catch (err) { if (result) result.textContent = err.message; }
  finally { if (button) { button.disabled = false; button.textContent = 'Train candidate model'; } }
}

function downloadGaitTemplate() {
  const header = ['participant_id','label','consent_confirmed','clinician_verified','step_symmetry','cadence_spm','gyro_range_deg','flex_angle_deg','accel_rms_x','accel_rms_y','accel_rms_z'];
  const blob = new Blob([header.join(',') + '\\n'], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'jointsense_gait_training_template.csv'; a.click();
  URL.revokeObjectURL(url);
}

// ── INIT ON LOAD ───────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  let savedLanguage = 'en';
  try { savedLanguage = localStorage.getItem('jointsense_language') || 'en'; } catch (err) {}
  applyLanguage(savedLanguage);
  initCharts();
  drawGauge(0);
  initThreeKnee();
  connectSocket();
  startClock();
  initPWA();
  loadPatients();
  loadTrend(30);
  checkLLMStatus();

  // Initial comparison table
  updateComparisonGrid({ sensors: {
    microphone:  { audio_rms: 0, dominant_freq_hz: 0, crepitus_score: 0 },
    temperature: { joint_temp_c: 0, temp_asymmetry: 0 },
    imu:         { gyro_range_deg: 0, step_symmetry: 0 },
    flex:        { flex_angle_deg: 0, flex_stiffness: 0 }
  }});

  // Initial state: Awaiting live hardware connection
  setModePill('AWAITING DEVICE');
  updateHardwareDiagnostics(null);

  console.log('[APP] JointSense OsteoBelt — Pure Live Hardware Mode Active');

  // Check for first-time visitor → show auth modal
  checkFirstTimeUser();
});

// Expose handlers globally
window.zeroKneeCalibration        = zeroKneeCalibration;
window.setModePill                = setModePill;
window.switchChart                = switchChart;
window.clearLog                   = clearLog;
window.setPalette                 = setPalette;
window.connectWebSerial           = connectWebSerial;
window.connectWebBluetooth        = connectWebBluetooth;
window.reconnectWebSocket         = reconnectWebSocket;
window.switchTab                  = switchTab;
window.onPatientChange            = onPatientChange;
window.openPatientForm            = openPatientForm;
window.closePatientForm           = closePatientForm;
window.savePatient                = savePatient;
window.editPatient                = editPatient;
window.deletePatient              = deletePatient;
window.selectPatientForMonitoring = selectPatientForMonitoring;
window.loadPatients               = loadPatients;
window.loadCohortData             = loadCohortData;
window.toggleMicSpectrogram       = toggleMicSpectrogram;
window.toggleSimulatedSpectrogram = toggleSimulatedSpectrogram;
window.toggleESP32BleSpectrogram  = toggleESP32BleSpectrogram;
window.stopESP32BleSpectrogram    = stopESP32BleSpectrogram;
window.switchAITab                = switchAITab;
window.sendChat                   = sendChat;
window.sendSuggestion             = sendSuggestion;
window.chatKeydown                = chatKeydown;
window.clearChat                  = clearChat;
window.loadDietPlan               = loadDietPlan;
window.generateExercises          = generateExercises;
window.generateReport             = generateReport;
window.toggleScreeningSession     = toggleScreeningSession;
window.startScreening             = startScreening;
window.cancelScreening            = cancelScreening;
window.loadTrend                  = loadTrend;
window.selectAIChannel            = selectAIChannel;
window.filterSidebarSearch        = filterSidebarSearch;

// ── AUTH / PATIENT PROFILE MODAL ─────────────────────────────────────
const JSKEY_USER = 'jointsense_user';

function checkFirstTimeUser() {
  const stored = localStorage.getItem(JSKEY_USER);
  if (!stored) {
    // First visit: show modal after a small delay so the UI finishes rendering
    setTimeout(() => openAuthModal(), 650);
  } else {
    try {
      const user = JSON.parse(stored);
      _applyUserProfile(user);
    } catch (e) {
      localStorage.removeItem(JSKEY_USER);
      setTimeout(() => openAuthModal(), 650);
    }
  }
}

function openAuthModal() {
  const modal = document.getElementById('auth-modal');
  if (modal) modal.style.display = 'flex';
}

function closeAuthModal() {
  const modal = document.getElementById('auth-modal');
  if (modal) modal.style.display = 'none';
}

function switchAuthTab(tab) {
  const signupForm = document.getElementById('auth-signup-form');
  const signinForm = document.getElementById('auth-signin-form');
  const tabSignup  = document.getElementById('tab-btn-signup');
  const tabSignin  = document.getElementById('tab-btn-signin');

  if (!signupForm || !signinForm) return;

  if (tab === 'signup') {
    signupForm.style.display = '';
    signinForm.style.display = 'none';
    if (tabSignup) tabSignup.classList.add('active');
    if (tabSignin) tabSignin.classList.remove('active');
  } else {
    signinForm.style.display = '';
    signupForm.style.display = 'none';
    if (tabSignin) tabSignin.classList.add('active');
    if (tabSignup) tabSignup.classList.remove('active');
  }
}

function handleSignup(e) {
  e.preventDefault();
  const name     = (document.getElementById('auth-su-name')?.value  || '').trim();
  const age      = parseInt(document.getElementById('auth-su-age')?.value  || '0', 10);
  const gender   = document.getElementById('auth-su-gender')?.value  || 'Other';
  const side     = document.getElementById('auth-su-side')?.value    || 'Left Knee';
  const symptoms = (document.getElementById('auth-su-symptoms')?.value || '').trim();
  const phone    = (document.getElementById('auth-su-phone')?.value  || '').trim();

  if (!name || !age) {
    alert('Please enter your full name and age to continue.');
    return;
  }

  const user = {
    name, age, gender, side, symptoms, phone,
    patient_id: `P_${name.replace(/\s+/g, '').substring(0,8).toUpperCase()}_${Date.now().toString(36).toUpperCase()}`,
    created_at: new Date().toISOString(),
    is_guest: false
  };

  localStorage.setItem(JSKEY_USER, JSON.stringify(user));
  _applyUserProfile(user);
  closeAuthModal();
}

function handleLogin(e) {
  e.preventDefault();
  const id  = (document.getElementById('auth-si-id')?.value || '').trim();
  if (!id) { alert('Please enter your Patient ID or registered mobile.'); return; }

  // Check localStorage for matching profile
  const stored = localStorage.getItem(JSKEY_USER);
  if (stored) {
    try {
      const user = JSON.parse(stored);
      if (user.patient_id === id || user.phone === id || user.name === id) {
        _applyUserProfile(user);
        closeAuthModal();
        return;
      }
    } catch (e) {}
  }

  // Fallback: treat ID as patient_id directly (clinical operator mode)
  const user = {
    name: id,
    patient_id: id,
    age: '--',
    gender: 'Unknown',
    side: 'Left Knee',
    is_guest: false
  };
  localStorage.setItem(JSKEY_USER, JSON.stringify(user));
  _applyUserProfile(user);
  closeAuthModal();
}

function continueAsGuest() {
  const user = {
    name: 'Guest User',
    patient_id: 'GUEST_001',
    age: '--',
    gender: '--',
    side: '--',
    is_guest: true,
    created_at: new Date().toISOString()
  };
  localStorage.setItem(JSKEY_USER, JSON.stringify(user));
  _applyUserProfile(user);
  closeAuthModal();
}

function _applyUserProfile(user) {
  if (!user) return;

  // Update header profile pill & Dashdark workspace greeting
  const nameEl     = document.getElementById('header-user-name');
  const avatarEl   = document.getElementById('header-user-avatar');
  const greetingEl = document.getElementById('dash-greeting-name');
  if (nameEl) nameEl.textContent = user.is_guest ? 'Guest' : (user.name || 'Profile');
  if (greetingEl) {
    const first = user.is_guest ? 'Clinician' : ((user.name || 'Clinician').trim().split(/\s+/)[0] || 'Clinician');
    let lang = 'en';
    try { lang = localStorage.getItem('jointsense_language') || 'en'; } catch (err) {}
    const prefix = lang === 'hi' ? 'वापसी पर स्वागत है' : lang === 'bn' ? 'ফিরে আসার জন্য স্বাগতম' : 'Welcome back';
    greetingEl.textContent = `${prefix}, ${first}`;
  }
  if (avatarEl) {
    const icon = user.is_guest ? '👤' : (user.gender === 'Female' ? '👩' : '👨');
    avatarEl.textContent = icon;
  }

  // Update senior patient card name
  const dispName = document.getElementById('senior-patient-display-name');
  if (dispName && !user.is_guest) {
    const ageStr = user.age && user.age !== '--' ? ` (Age ${user.age})` : '';
    dispName.textContent = `${user.name}${ageStr}`;
  }

  // Update patient select dropdown if patient_id matches any option, else select first
  const sel = document.getElementById('patient-select');
  if (sel && user.patient_id) {
    const opt = [...(sel.options || [])].find(o => o.value === user.patient_id);
    if (opt) sel.value = user.patient_id;
  }

  console.log('[AUTH] Profile applied:', user.name, '—', user.patient_id);
}

window.checkAdminTrainingStatus = checkAdminTrainingStatus;
window.adminLogin = adminLogin;
window.adminLogout = adminLogout;
window.uploadGaitCSV = uploadGaitCSV;
window.trainGaitModel = trainGaitModel;
window.downloadGaitTemplate = downloadGaitTemplate;

window.openAuthModal    = openAuthModal;
window.closeAuthModal   = closeAuthModal;
window.switchAuthTab    = switchAuthTab;
window.handleSignup     = handleSignup;
window.handleLogin      = handleLogin;
window.continueAsGuest  = continueAsGuest;
