export function connectClock(clock) {
  let period = Number(clock.dataset.period);
  const slider = clock.querySelector('input');
  const planet = clock.querySelector('[data-clock-planet]');
  const earth = clock.querySelector('[data-clock-earth]');
  const elapsed = clock.querySelector('[data-clock-days]');
  const display = clock.querySelector('.orbit-display');
  const buttons = clock.querySelectorAll('[data-days]');
  const play = clock.querySelector('[data-clock-play]');
  const summary = planet.parentElement;
  let frame = 0;
  const numbers = new Intl.NumberFormat('en', {maximumSignificantDigits: 4});
  const daysFormat = new Intl.NumberFormat('en', {maximumFractionDigits: 3});

  function show(days) {
    const planetTurns = days / period;
    const earthTurns = days / 365.25;
    planet.textContent = numbers.format(planetTurns);
    earth.textContent = numbers.format(earthTurns);
    elapsed.textContent = daysFormat.format(days);
    slider.value = String(days);
    slider.setAttribute('aria-valuetext', elapsed.textContent + ' Earth days, ' + planet.textContent + ' planet orbits');
    display.style.setProperty('--planet-angle', (planetTurns % 1) * 360 + 'deg');
    display.style.setProperty('--earth-angle', (earthTurns % 1) * 360 + 'deg');
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    play.textContent = 'Play';
    play.setAttribute('aria-label', 'Play orbit clock');
    summary.setAttribute('aria-live', 'polite');
  }

  play.addEventListener('click', () => {
    if (frame) { stop(); return; }
    if (slider.valueAsNumber >= Number(slider.max)) show(0);
    play.textContent = 'Pause';
    play.setAttribute('aria-label', 'Pause orbit clock');
    summary.setAttribute('aria-live', 'off');
    const daysPerSecond = Math.min(365.25, period) / 4;
    let last = performance.now();
    function advance(now) {
      if (clock.hidden || document.hidden) { stop(); return; }
      const days = Math.min(Number(slider.max), slider.valueAsNumber + (now - last) * daysPerSecond / 1000);
      last = now;
      show(days);
      if (days >= Number(slider.max)) stop();
      else frame = requestAnimationFrame(advance);
    }
    frame = requestAnimationFrame(advance);
  });

  document.addEventListener('visibilitychange', () => { if (document.hidden && frame) stop(); });
  slider.addEventListener('input', () => { stop(); show(slider.valueAsNumber); });
  for (const button of buttons) {
    button.addEventListener('click', () => { stop(); show(Number(button.dataset.days)); });
  }
  clock.querySelector('.clock-controls').hidden = false;

  return function selectPlanet(name, measurement, paper, formattedPeriod, host) {
    const [hostName, binary] = host || ['Host unreported', null];
    clock.querySelector('[data-clock-host]').textContent = host ? (binary === 1 ? 'Host pair · ' : 'Host · ') + hostName : 'Host unreported';
    clock.querySelector('[data-clock-kind]').dataset.clockKind = binary === 1 ? 'pair' : binary === 0 ? 'star' : 'unknown';
    if (name !== clock.dataset.name || period !== measurement[0]) {
      stop();
      period = measurement[0];
      clock.dataset.name = name;
      clock.dataset.period = String(period);
      for (const label of clock.querySelectorAll('[data-clock-name]')) label.textContent = name;
      slider.max = String(Math.max(365.25, period));
      clock.querySelector('[data-planet-year]').dataset.days = String(period);
      const source = document.createElement('a');
      source.textContent = paper[0];
      source.href = paper[1];
      clock.querySelector('[data-clock-citation]').replaceChildren(
        name + ' uses ' + formattedPeriod + ' days from ', source, ', the archive default.',
        measurement[1] === null && measurement[2] === null ? ' No uncertainty supplied for this period.' : ''
      );
      show(365.25);
    }
    clock.hidden = false;
  };
}

if (document.body.classList.contains('record')) connectClock(document.querySelector('.orbit-clock'));
