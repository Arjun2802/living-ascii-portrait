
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

  // MediaPipe face oval landmark indices
  const FACE_OVAL = [
    10,338,297,332,284,251,389,356,454,323,
    361,288,397,365,379,378,400,377,152,148,
    176,149,150,136,172,58,132,93,234,127,
    162,21,54,103,67,109
  ];

  let image = null;
  let landmarks = null;
  let faceMesh = null;
  let mode = 'interactive';
  let paused = false;
  let invert = false;
  let frame = 0;

  let mouse = { x: 0.5, y: 0.5 };

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', {
    willReadFrequently: true
  });

  const eyeCanvas = document.createElement('canvas');
  const eyeCtx = eyeCanvas.getContext('2d', {
    willReadFrequently: true
  });

  let faceCrop = null;

  // Cursor tracking
  stage.addEventListener('pointermove', e => {
    const r = stage.getBoundingClientRect();

    mouse.x = (e.clientX - r.left) / r.width;
    mouse.y = (e.clientY - r.top) / r.height;
  });

  // Face detection
  async function initializeFaceMesh() {
    if (faceMesh) return faceMesh;

    faceMesh = new FaceMesh({
      locateFile: file =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`
    });

    faceMesh.setOptions({
      maxNumFaces: 1,
      refineLandmarks: true,
      minDetectionConfidence: 0.6,
      minTrackingConfidence: 0.6
    });

    faceMesh.onResults(results => {
      landmarks =
        results.multiFaceLandmarks?.[0] || null;
    });

    return faceMesh;
  }

  // Upload image
  fileInput.addEventListener('change', e => {
    const file = e.target.files[0];

    if (!file) return;

    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = async () => {
      image = img;
      landmarks = null;
      faceCrop = null;

      hint.style.display = 'none';

      try {
        const mesh = await initializeFaceMesh();
        await mesh.send({ image: img });

        if (!landmarks) {
          alert('No face detected. Please upload a clear face photo.');
        }
      } catch (err) {
        console.error(err);
        alert('Face detection failed. Check your internet.');
      }

      URL.revokeObjectURL(url);
    };

    img.src = url;
  });

  // Calculate face-only crop
  
function calculateFaceCrop() {
  if (!landmarks) return null;

  const originalPoints = FACE_OVAL.map(index => ({
    x: landmarks[index].x,
    y: landmarks[index].y
  }));

  const centerX =
    originalPoints.reduce((s, p) => s + p.x, 0) /
    originalPoints.length;

  const centerY =
    originalPoints.reduce((s, p) => s + p.y, 0) /
    originalPoints.length;

  // Expand the face boundary to preserve more of the head
  const points = originalPoints.map(p => ({
    x: Math.max(0, Math.min(1,
      centerX + (p.x - centerX) * 1.28
    )),
    y: Math.max(0, Math.min(1,
      centerY + (p.y - centerY) * 1.38
    ))
  }));

  const xs = points.map(p => p.x * image.width);
  const ys = points.map(p => p.y * image.height);

  const minX = Math.max(0, Math.min(...xs));
  const maxX = Math.min(image.width, Math.max(...xs));

  const minY = Math.max(0, Math.min(...ys));
  const maxY = Math.min(image.height, Math.max(...ys));

  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
    points: points.map(p => ({
      x: p.x * image.width,
      y: p.y * image.height
    }))
  };
}


  // Convert original face landmarks to cropped canvas coordinates
  function mapPoint(p, width, height) {
    return {
      x: ((p.x * image.width - faceCrop.x) /
        faceCrop.width) * width,

      y: ((p.y * image.height - faceCrop.y) /
        faceCrop.height) * height
    };
  }

  // Create face mask: everything outside the face stays black
  
function drawFaceOnly(width, height) {
  ctx.clearRect(0, 0, width, height);

  ctx.save();
  ctx.beginPath();

  faceCrop.points.forEach((p, i) => {
    const x =
      ((p.x - faceCrop.x) / faceCrop.width) * width;

    const y =
      ((p.y - faceCrop.y) / faceCrop.height) * height;

    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  });

  ctx.closePath();
  ctx.clip();

  ctx.drawImage(
    image,
    faceCrop.x,
    faceCrop.y,
    faceCrop.width,
    faceCrop.height,
    0,
    0,
    width,
    height
  );

  ctx.restore();
}


  // Eyes follow pointer
  function moveEyes(width, height) {
    if (mode !== 'interactive' || !landmarks) return;

    const eyes = [
      { iris: 468, corners: [33, 133] },
      { iris: 473, corners: [362, 263] }
    ];

    for (const eye of eyes) {
      const iris = landmarks[eye.iris];

      if (!iris) continue;

      const a = mapPoint(landmarks[eye.corners[0]], width, height);
      const b = mapPoint(landmarks[eye.corners[1]], width, height);
      const p = mapPoint(iris, width, height);

      const eyeWidth = Math.hypot(
        a.x - b.x,
        a.y - b.y
      );

      const radius = Math.max(1, eyeWidth * 0.10);

      const dx = mouse.x * width - p.x;
      const dy = mouse.y * height - p.y;
      const distance = Math.hypot(dx, dy) || 1;

      const shift = eyeWidth * 0.10;

      const targetX = p.x + dx / distance * shift;
      const targetY = p.y + dy / distance * shift;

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
        p.x - radius,
        p.y - radius,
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

  // Mode switch
  modeBtn.onclick = () => {
    mode = mode === 'interactive'
      ? 'terminal'
      : 'interactive';

    modeBtn.textContent =
      'Mode: ' +
      (mode === 'interactive' ? 'Interactive' : 'Terminal');

    stage.classList.toggle('terminal', mode === 'terminal');
    stage.classList.toggle('interactive', mode === 'interactive');
  };

  pauseBtn.onclick = () => {
    paused = !paused;
    pauseBtn.textContent = paused ? 'Resume' : 'Pause';
  };

  invertBtn.onclick = () => {
    invert = !invert;
  };

  color.oninput = () => {
    output.style.color = color.value;
  };

  resetBtn.onclick = () => {
    density.value = 12;
    motion.value = 35;
    color.value = '#65ff9a';
    output.style.color = color.value;
    invert = false;
    mouse = { x: 0.5, y: 0.5 };
  };

  // Main animation
  function animate() {
    requestAnimationFrame(animate);

    if (paused || !image || !landmarks) return;

    frame += 0.035;

    faceCrop = calculateFaceCrop();

    if (!faceCrop) return;

    const cols = Number(density.value) * 12;

    const rows = Math.max(
      1,
      Math.round(
        cols * faceCrop.height / faceCrop.width * 0.48
      )
    );

    canvas.width = eyeCanvas.width = cols;
    canvas.height = eyeCanvas.height = rows;

    // Draw ONLY the face
    drawFaceOnly(cols, rows);

    eyeCtx.clearRect(0, 0, cols, rows);
    eyeCtx.drawImage(canvas, 0, 0);

    // Move pupils toward cursor
    moveEyes(cols, rows);

    const pixels = eyeCtx.getImageData(
      0, 0, cols, rows
    ).data;

    const strength = Number(motion.value) / 100;

    let ascii = '';

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = (y * cols + x) * 4;

        // Transparent pixels outside face = empty space
        if (pixels[i + 3] < 10) {
          ascii += ' ';
          continue;
        }

        let brightness = (
          pixels[i] * 0.299 +
          pixels[i + 1] * 0.587 +
          pixels[i + 2] * 0.114
        ) / 255;

        if (invert) {
          brightness = 1 - brightness;
        }

        const wave =
          Math.sin(x * 0.16 + frame) *
          Math.cos(y * 0.12 - frame) *
          strength * 0.08;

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
