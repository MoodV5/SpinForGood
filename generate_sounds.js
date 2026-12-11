const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'assets', 'sounds');
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

function writeWav(filename, generateSamples) {
  const sampleRate = 44100;
  const samples = generateSamples(sampleRate);
  
  const buffer = Buffer.alloc(44 + samples.length * 2);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + samples.length * 2, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); 
  buffer.writeUInt16LE(1, 20); 
  buffer.writeUInt16LE(1, 22); 
  buffer.writeUInt32LE(sampleRate, 24); 
  buffer.writeUInt32LE(sampleRate * 2, 28); 
  buffer.writeUInt16LE(2, 32); 
  buffer.writeUInt16LE(16, 34); 
  buffer.write('data', 36);
  buffer.writeUInt32LE(samples.length * 2, 40);
  
  for (let i = 0; i < samples.length; i++) {
    const val = Math.max(-32768, Math.min(32767, Math.floor(samples[i] * 32767)));
    buffer.writeInt16LE(val, 44 + i * 2);
  }
  
  fs.writeFileSync(path.join(dir, filename), buffer);
  console.log(`Generated ${filename}`);
}

// 1. Tap: small pop
writeWav('tap.wav', (sr) => {
  const len = Math.floor(sr * 0.05);
  const s = new Float32Array(len);
  for(let i=0; i<len; i++) {
    const t = i/sr;
    const freq = 800 - t*8000;
    const env = 1 - (i/len);
    s[i] = Math.sin(2 * Math.PI * freq * t) * env * 0.3;
  }
  return s;
});

// 2. Lever: mechanical clunk
writeWav('lever.wav', (sr) => {
  const len = Math.floor(sr * 0.3);
  const s = new Float32Array(len);
  for(let i=0; i<len; i++) {
    const t = i/sr;
    const env = Math.exp(-t * 15);
    s[i] = (Math.random() * 2 - 1) * env * 0.4;
  }
  return s;
});

// 3. Spin loop: ticking reel
writeWav('spin.wav', (sr) => {
  const len = Math.floor(sr * 0.1); // exactly 100ms for 10 ticks per sec
  const s = new Float32Array(len);
  for(let i=0; i<len; i++) {
    const t = i/sr;
    const env = t < 0.02 ? Math.exp(-t * 200) : 0;
    s[i] = (Math.random() * 2 - 1) * env * 0.2;
  }
  return s;
});

// 4. Stop: thud
writeWav('stop.wav', (sr) => {
  const len = Math.floor(sr * 0.15);
  const s = new Float32Array(len);
  for(let i=0; i<len; i++) {
    const t = i/sr;
    const env = Math.exp(-t * 30);
    s[i] = Math.sin(2 * Math.PI * 150 * t) * env * 0.5;
  }
  return s;
});

// 5. Win: coin ring
writeWav('win.wav', (sr) => {
  const len = Math.floor(sr * 1.0);
  const s = new Float32Array(len);
  for(let i=0; i<len; i++) {
    const t = i/sr;
    const env = Math.exp(-t * 3);
    s[i] = Math.sin(2 * Math.PI * 880 * t) * env * 0.4 + Math.sin(2 * Math.PI * 1100 * t) * env * 0.3;
  }
  return s;
});

// 6. Lose: sad
writeWav('lose.wav', (sr) => {
  const len = Math.floor(sr * 0.8);
  const s = new Float32Array(len);
  for(let i=0; i<len; i++) {
    const t = i/sr;
    const env = Math.exp(-t * 4);
    s[i] = Math.sin(2 * Math.PI * (200 - t*100) * t) * env * 0.5;
  }
  return s;
});
