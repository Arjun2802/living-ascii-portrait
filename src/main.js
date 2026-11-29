
(() => {
  const $ = id => document.getElementById(id);

  const output = $('output');
  const stage = $('stage');
  const fileInput = $('file');
  const density = $('density');
  const motion = $('motion');
  const color = $('color');
  const modeBtn = $('modeBtn');
  const pauseBtn = $('pauseBtn');
  const invertBtn = $('invertBtn');
  const resetBtn = $('resetBtn');
  const hint = $('hint');

  const ramp = '@%#*+=-:. ';

  let image = null;
  let mode = 'interactive';
  let paused = false;
  let invert = false;
  let frame = 0;

  let mouse = { x: 0.5, y: 0.5 };
  let landmarks = null;
  let faceMesh = null;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', {
    willReadFrequently: true
  });

  const eyeCanvas = document.createElement('canvas');
  const eyeCtx = eyeCanvas.getContext('2d', {
    willReadFrequently: true
  });

  // Track cursor position
  stage.addEventListener('pointermove', e => {
    const rect = stage.getBoundingClientRect();

    mouse.x = (e.clientX - rect.left) / rect.width;
    mouse.y = (e.clientY - rect.top) / rect.height;
  });

  // Initialize MediaPipe face detection
  async function initializeFaceMesh() {
    if (faceMesh) return faceMesh;

    faceMesh = new FaceMesh({
      locateFile: file =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`
    });

    faceMesh.setOptions({
      maxNumFaces: 1,
      refineLandmarks: true,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5
    });

    faceMesh.onResults(results => {
      landmarks =
        results.multiFaceLandmarks?.[0] || null;
    });

    return faceMesh;
  }

  // Upload image
  fileInput.addEventListener('change', async e => {
    const file = e.target.files[0];

    if (!file) return;

    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = async () => {
      image = img;
      landmarks = null;

      hint.style.display = 'none';

      try {
        const mesh = await initializeFaceMesh();
        await mesh.send({ image: img });
      } catch (error) {
        console.error(error);
        alert('Face detection failed. Check your internet connection.');
      }

      URL.revokeObjectURL(url);
    };

    img.src = url;
  });

  // Make eyes follow the cursor
  function moveEyes() {
    if (!landmarks || mode !== 'interactive') return;

    const width = canvas.width;
    const height = canvas.height;

    // MediaPipe iris landmark positions
    const eyes = [
      { iris: 468, corners: [33, 133] },
      { iris: 473, corners: [362, 263] }
    ];

    for (const eye of eyes) {
      const iris = landmarks[eye.iris];
      const cornerA = landmarks[eye.corners[0]];
      const cornerB = landmarks[eye.corners[1]];

      if (!iris || !cornerA || !cornerB) continue;

      const x = iris.x * width;
      const y = iris.y * height;

      const eyeWidth = Math.hypot(
        (cornerA.x - cornerB.x) * width,
        (cornerA.y - cornerB.y) * height
      );

      const radius = Math.max(1, eyeWidth * 0.11);

      const dx = mouse.x * width - x;
      const dy = mouse.y * height - y;

      const distance = Math.hypot(dx, dy) || 1;

      const movement = eyeWidth * 0.12;

      const targetX = x + (dx / distance) * movement;
      const targetY = y + (dy / distance) * movement;

      eyeCtx.save();

      eyeCtx.beginPath();
      eyeCtx.arc(
        targetX,
        targetY,
        radius,
        0,
        Math.PI * 2
      );
      eyeCtx.clip();

      eyeCtx.drawImage(
        canvas,
        x - radius,
        y - radius,
        radius * 2,
        radius * 2,
        targetX - radius,
        targetY - radius,
        radius * 2,
        radius * 2
      );

      eyeCtx.restore();
    }
  }

  // Switch modes
  modeBtn.onclick = () => {
    mode =
      mode === 'interactive'
        ? 'terminal'
        : 'interactive';

    modeBtn.textContent =
      'Mode: ' +
      (mode === 'interactive' ? 'Interactive' : 'Terminal');

    stage.classList.toggle(
      'terminal',
      mode === 'terminal'
    );

    stage.classList.toggle(
      'interactive',
      mode === 'interactive'
    );
  };

  // Pause animation
  pauseBtn.onclick = () => {
    paused = !paused;
    pauseBtn.textContent = paused ? 'Resume' : 'Pause';
  };

  // Invert brightness
  invertBtn.onclick = () => {
    invert = !invert;
  };

  // Change ASCII color
  color.oninput = () => {
    output.style.color = color.value;
  };

  // Reset settings
  resetBtn.onclick = () => {
    density.value = 12;
    motion.value = 35;
    color.value = '#65ff9a';
    output.style.color = color.value;
    invert = false;
    mouse = { x: 0.5, y: 0.5 };
  };

  // Animation loop
  function animate() {
    requestAnimationFrame(animate);

    if (paused || !image) return;

    frame += 0.035;

    const cols = Number(density.value) * 8;

    const rows = Math.max(
      1,
      Math.round(
        cols * image.height / image.width * 0.48
      )
    );

    canvas.width = eyeCanvas.width = cols;
    canvas.height = eyeCanvas.height = rows;

    // Draw original portrait
    ctx.clearRect(0, 0, cols, rows);
    ctx.drawImage(image, 0, 0, cols, rows);

    // Draw portrait into eye animation canvas
    eyeCtx.clearRect(0, 0, cols, rows);
    eyeCtx.drawImage(canvas, 0, 0);

    // Apply eye movement
    moveEyes();

    const pixels = eyeCtx.getImageData(
      0, 0, cols, rows
    ).data;

    const strength = Number(motion.value) / 100;

    let ascii = '';

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = (y * cols + x) * 4;

        let brightness = (
          pixels[i] * 0.299 +
          pixels[i + 1] * 0.587 +
          pixels[i + 2] * 0.114
        ) / 255;

        if (invert) {
          brightness = 1 - brightness;
        }

        const wave =
          Math.sin(x * 0.23 + frame) *
          Math.cos(y * 0.18 - frame * 0.7) *
          strength * 0.12;

        brightness = Math.max(
          0,
          Math.min(1, brightness + wave)
        );

        const index = Math.min(
          ramp.length - 1,
          Math.floor(
            (1 - brightness) * (ramp.length - 1)
          )
        );

        ascii += ramp[index];
      }

      ascii += '\n';
    }

    output.textContent = ascii;
  }

  animate();
})();
