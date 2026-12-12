(() => {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;

  const dive = document.querySelector('.dive');
  const hero = document.querySelector('.hero');
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Play ocean sounds';
  const caption = document.querySelector('.weather-caption');
  if (document.documentElement.classList.contains('weather')) {
    const controls = document.createElement('div');
    controls.className = 'weather-caption ocean-sound';
    controls.append(button);
    document.querySelector('#wx').after(controls);
  } else {
    caption.append(button);
  }

  let audio, loop, filter, volume, source, starting = false;

  function makeLoop() {
    const rate = 24000;
    const buffer = audio.createBuffer(1, 30 * rate, rate);
    const samples = buffer.getChannelData(0);
    let swell = 0, foam = 0;
    for (let i = 0; i < samples.length; i++) {
      const phase = 2 * Math.PI * i / samples.length;
      const wave = (1 + Math.sin(phase * 4 + .7 * Math.sin(phase * 2))) / 2;
      const wash = Math.pow(wave, 3);
      const noise = 2 * Math.random() - 1;
      swell += .018 * (noise - swell);
      foam += .19 * (noise - foam);
      samples[i] = swell * (.28 + .45 * wave) + foam * (.04 + .33 * wash);
    }

    // Blend the tail into the beginning so the noise can loop without a click.
    const overlap = rate / 10;
    for (let i = 0; i < overlap; i++) {
      const blend = i / overlap;
      samples[i] = samples[samples.length - overlap + i] * (1 - blend) + samples[i] * blend;
    }
    return buffer;
  }

  function updateSound() {
    if (!source) return;
    const surface = dive ? dive.getBoundingClientRect().top + 14 : hero.getBoundingClientRect().bottom;
    const depth = Math.max(0, innerHeight * .35 - surface);
    const air = Math.exp(-depth / 450);
    const time = audio.currentTime;
    filter.frequency.setTargetAtTime(380 + 4200 * air, time, .18);
    volume.gain.setTargetAtTime(document.hidden ? 0 : .065 + .075 * air, time, .18);
  }

  button.addEventListener('click', async () => {
    if (starting) return;
    if (source) {
      volume.gain.setTargetAtTime(0, audio.currentTime, .035);
      source.stop(audio.currentTime + .2);
      source = null;
      button.textContent = 'Play ocean sounds';
      return;
    }

    starting = true;
    try {
      audio ??= new Audio();
      await audio.resume();
      loop ??= makeLoop();
      const next = audio.createBufferSource();
      next.buffer = loop;
      next.loop = true;
      next.loopEnd = loop.duration - .1;
      const lowpass = audio.createBiquadFilter();
      lowpass.Q.value = 0;
      const gain = audio.createGain();
      gain.gain.value = 0;
      next.connect(lowpass).connect(gain).connect(audio.destination);
      next.onended = () => {
        next.disconnect();
        lowpass.disconnect();
        gain.disconnect();
      };
      next.start();
      filter = lowpass;
      volume = gain;
      source = next;
      updateSound();
      button.textContent = 'Pause ocean sounds';
    } catch {
      button.textContent = 'Retry ocean sounds';
    } finally {
      starting = false;
    }
  });

  addEventListener('scroll', updateSound, {passive:true});
  addEventListener('resize', updateSound);
  document.addEventListener('visibilitychange', updateSound);
})();
