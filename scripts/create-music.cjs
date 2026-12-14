// Original looping eight-bar theme for the arcade.
const fs = require('node:fs');
const rate = 22050;
const melody = [
  76, 79, 81, 0, 79, 76, 74, 0, 72, 76, 79, 83, 81, 0, 79, 0, 74, 77, 81, 0, 79, 77, 76, 74, 72, 0, 67, 0, 69, 71, 72,
  74,
];
const audio = Buffer.alloc(44 + rate * 16);
audio.write('RIFF');
audio.writeUInt32LE(audio.length - 8, 4);
audio.write('WAVEfmt ', 8);
audio.writeUInt32LE(16, 16);
audio.writeUInt16LE(1, 20);
audio.writeUInt16LE(1, 22);
audio.writeUInt32LE(rate, 24);
audio.writeUInt32LE(rate * 2, 28);
audio.writeUInt16LE(2, 32);
audio.writeUInt16LE(16, 34);
audio.write('data', 36);
audio.writeUInt32LE(audio.length - 44, 40);
const tone = (n, t) =>
  n ? Math.sin(2 * Math.PI * 440 * 2 ** ((n - 69) / 12) * t) * Math.min(1, t * 100) * Math.exp(-12 * t) : 0;
for (let i = 0; i < rate * 8; i++) {
  const t = i / rate,
    step = Math.floor(t * 4);
  const v = tone(melody[step], t % 0.25) + 0.55 * tone([48, 45, 41, 43][Math.floor(t / 2)], t % 0.5);
  audio.writeInt16LE(Math.round(5900 * v), 44 + 2 * i);
}
fs.writeFileSync('assets/sounds/music.wav', audio);
