let html5QrCode;
let isLocked = false;
let currentCameraId = null;
let torchOn = false;

const statusBox = document.querySelector('#scanStatus');
const cameraSelect = document.querySelector('#cameraSelect');
const torchBtn = document.querySelector('#torchBtn');

function playTone(type) {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  const ctx = new AudioContext();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.frequency.value = type === 'success' ? 880 : 180;
  gain.gain.value = 0.08;
  osc.start();
  setTimeout(() => {
    osc.stop();
    ctx.close();
  }, type === 'success' ? 160 : 320);
}

function showResult(kind, title, details = '') {
  statusBox.className = `scan-status ${kind === 'success' ? 'success' : kind === 'error' ? 'error' : ''}`;
  statusBox.innerHTML = `<div><h1>${title}</h1>${details ? `<p>${details}</p>` : ''}</div>`;
}

async function handleScan(decodedText) {
  if (isLocked) return;
  isLocked = true;
  try {
    const response = await fetch('/api/check-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: decodedText })
    });
    const data = await response.json();
    if (data.outcome === 'success') {
      playTone('success');
      showResult('success', `Welcome, ${data.guest.full_name}`, `Guest #${data.guest.guest_id}<br>Check-in Successful`);
    } else if (data.outcome === 'already_checked_in') {
      playTone('error');
      showResult('error', 'Already Checked In', `${data.guest.full_name}<br>First scanned: ${new Date(data.guest.checked_in_at).toLocaleString()}`);
    } else {
      playTone('error');
      showResult('error', 'Invalid Invitation');
    }
  } catch (error) {
    playTone('error');
    showResult('error', 'Connection Error', 'Please check internet and try again.');
  }
  setTimeout(() => {
    showResult('', 'Ready to Scan', '<span class="muted">Point the camera at the invitation QR code.</span>');
    isLocked = false;
  }, 2000);
}

async function startScanner(cameraId) {
  if (html5QrCode?.isScanning) await html5QrCode.stop();
  currentCameraId = cameraId;
  await html5QrCode.start(
    cameraId,
    { fps: 10, qrbox: (width, height) => ({ width: Math.min(width * 0.82, 320), height: Math.min(height * 0.82, 320) }) },
    handleScan
  );
}

async function boot() {
  if (!window.Html5Qrcode) {
    showResult('error', 'Scanner Library Unavailable', 'Connect to the internet and reload this page.');
    return;
  }
  html5QrCode = new Html5Qrcode('reader');
  const cameras = await Html5Qrcode.getCameras();
  if (!cameras.length) {
    showResult('error', 'No Camera Found');
    return;
  }
  cameraSelect.innerHTML = cameras.map((camera) => `<option value="${camera.id}">${camera.label || 'Camera'}</option>`).join('');
  const backCamera = cameras.find((camera) => /back|rear|environment/i.test(camera.label));
  await startScanner((backCamera || cameras[0]).id);
  cameraSelect.value = currentCameraId;
}

cameraSelect.addEventListener('change', () => startScanner(cameraSelect.value));

torchBtn.addEventListener('click', async () => {
  try {
    const caps = html5QrCode.getRunningTrackCapabilities?.();
    if (!caps?.torch) return;
    torchOn = !torchOn;
    await html5QrCode.applyVideoConstraints({ advanced: [{ torch: torchOn }] });
    torchBtn.textContent = torchOn ? 'Light On' : 'Light';
  } catch {
    torchBtn.textContent = 'No Light';
  }
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
boot().catch(() => showResult('error', 'Camera Permission Needed', 'Allow camera access and reload if prompted.'));
