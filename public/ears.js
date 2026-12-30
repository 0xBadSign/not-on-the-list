// For people who would rather talk than type. Listens until they have finished, and gives back the recording.

const LONGEST = 12_000;
const PAUSE = 1_300; // so long nobody says anything after they have said something
const THOUGHT = 2_000; // longer after the first word or two, because that is where people stop to think
const LOOK = 60;

export const canListen = () => Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

/**
 * @param {(level: number) => void} onlevel how loud it is right now, from 0 to 1
 * @returns {Promise<{recording: Promise<Blob | null>, stop: () => void}>} null when nobody said anything
 */
export async function listen(onlevel) {
  const ctx = new AudioContext(); // first of all, some browsers only allow it right after a click
  const microphone = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).catch((error) => {
    ctx.close();
    throw error;
  });
  const recorder = new MediaRecorder(microphone, { audioBitsPerSecond: 32_000 });
  const pieces = [];
  recorder.ondataavailable = ({ data }) => pieces.push(data);

  const ear = new AnalyserNode(ctx, { fftSize: 1024 });
  ctx.createMediaStreamSource(microphone).connect(ear);
  const wave = new Float32Array(ear.fftSize);

  let floor = Infinity; // how loud the room is when nobody talks
  let first = 0; // when somebody was heard at all
  let heard = 0; // and when last
  const began = performance.now();
  const stop = () => recorder.state === 'recording' && recorder.stop();
  const watch = setInterval(() => {
    ear.getFloatTimeDomainData(wave);
    const loud = Math.sqrt(wave.reduce((sum, x) => sum + x * x, 0) / wave.length);
    const now = performance.now();
    floor = Math.min(floor, Math.max(loud, 0.002));
    if (ctx.state !== 'running' || loud > floor * 3 + 0.008) { // where nobody may measure, one stops by hand
      heard = now;
      first ||= now;
    }
    onlevel(Math.min(1, Math.sqrt(loud) * 2.2));
    if (now - began > LONGEST || (heard && now - heard > (heard - first < 1_000 ? THOUGHT : PAUSE))) stop();
  }, LOOK);

  const recording = new Promise((resolve) => {
    recorder.onstop = () => {
      clearInterval(watch);
      microphone.getTracks().forEach((track) => track.stop());
      ctx.close();
      onlevel(0);
      resolve(heard ? new Blob(pieces, { type: recorder.mimeType.split(';')[0] }) : null);
    };
  });
  recorder.start();
  return { recording, stop };
}
