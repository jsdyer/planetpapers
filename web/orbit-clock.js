export function connectClock(clock) {
  let period = Number(clock.dataset.period);
  const slider = clock.querySelector('#clock-elapsed');
  const entry = clock.querySelector('[data-clock-entry]');
  const error = clock.querySelector('#day-error');
  const sentence = clock.querySelector('[data-clock-sentence]');
  const planet = clock.querySelector('[data-clock-planet]');
  const earth = clock.querySelector('[data-clock-earth]');
  const elapsed = clock.querySelector('[data-clock-days]');
  const unit = clock.querySelector('[data-clock-unit]');
  const display = clock.querySelector('.orbit-display');
  const buttons = clock.querySelectorAll('[data-days]');
  const play = clock.querySelector('[data-clock-play]');
  const summary = clock.querySelector('.clock-total');
  let frame = 0;
  let referenceDays = 365.25;
  const reference = clock.querySelector('.clock-system');
  const referenceName = reference.querySelector('.earth-key');
  const referenceHost = reference.querySelector('small');
  const referenceStar = reference.querySelector('.clock-host');
  const fullSpan = () => Math.max(365.25, period, referenceDays);

  const numbers = new Intl.NumberFormat('en', {maximumSignificantDigits: 4});
  const daysFormat = new Intl.NumberFormat('en', {maximumFractionDigits: 3});

  function show(days, editing = false) {
    if (!Number.isFinite(days / period) || days > Number.MAX_SAFE_INTEGER) {
      error.textContent = 'Choose a shorter time span.';
      error.hidden = false;
      entry.setAttribute('aria-invalid', 'true');
      return;
    }
    error.hidden = true;
    entry.removeAttribute('aria-invalid');
    if (days > Number(slider.max)) slider.max = String(days);
    const planetTurns = days / period;
    const earthTurns = days / referenceDays;
    planet.textContent = numbers.format(planetTurns);
    earth.textContent = numbers.format(earthTurns);
    elapsed.textContent = daysFormat.format(days);
    const label=elapsed.textContent === '1' ? 'Earth day' : 'Earth days';
    if(unit)unit.textContent=label;
    planet.nextElementSibling.textContent = planet.textContent === '1' ? 'orbit' : 'orbits';
    earth.nextElementSibling.textContent = earth.textContent === '1' ? 'orbit' : 'orbits';
    sentence.textContent = ' · ' + referenceName.textContent + ' ' + earth.textContent + ', ' + clock.dataset.name + ' ' + planet.textContent;
    if (!editing) entry.value = String(days);
    slider.value = String(days);
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.days) === days));
    }
    slider.setAttribute('aria-valuetext', elapsed.textContent + ' ' + label + ', ' + earth.textContent + ' ' + earth.nextElementSibling.textContent + ' for ' + referenceName.textContent + ', ' + planet.textContent + ' for ' + clock.dataset.name);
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
    const daysPerSecond = Math.min(referenceDays, period) / 4;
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
  entry.addEventListener('input', () => {
    stop();
    if (entry.value && entry.validity.valid) {
      slider.max = String(Math.max(fullSpan(), Math.min(entry.valueAsNumber, Number.MAX_SAFE_INTEGER)));
      show(entry.valueAsNumber, true);
    } else {
      error.textContent = 'Enter zero or a positive number of Earth days.';
      error.hidden = false;
      entry.setAttribute('aria-invalid', 'true');
    }
  });
  slider.addEventListener('input', () => { stop(); show(slider.valueAsNumber); });
  for (const button of buttons) {
    button.addEventListener('click', () => {
      stop();
      slider.max = String(fullSpan());
      show(Number(button.dataset.days));
    });
  }
  if (period > 0) show(slider.valueAsNumber);
  clock.querySelector('.clock-controls').hidden = false;

  function selectPlanet(name, measurement, paper, formattedPeriod, host) {
    const [hostName, binary] = host || ['Host unreported', null];
    clock.querySelector('[data-clock-host]').textContent = host ? (binary === 1 ? 'Host pair · ' : 'Host · ') + hostName : 'Host unreported';
    clock.querySelector('[data-clock-kind]').dataset.clockKind = binary === 1 ? 'pair' : binary === 0 ? 'star' : 'unknown';
    if (name !== clock.dataset.name || period !== measurement[0]) {
      stop();
      period = measurement[0];
      clock.dataset.name = name;
      clock.dataset.period = String(period);
      for (const label of clock.querySelectorAll('[data-clock-name]')) label.textContent = name;
      slider.max = String(fullSpan());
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
  }
  selectPlanet.against = (other, at) => {
    stop();
    referenceDays = other?.period || 365.25;
    referenceName.textContent = other?.name || 'Earth';
    const [host, binary] = other ? other.host || [] : ['Sun',0];
    referenceHost.textContent = !host ? 'Host unreported' : (binary===1?'Host pair · ':'Host · ') + host;
    referenceStar.dataset.clockKind = binary===1 ? 'pair' : binary===0 ? 'star' : 'unknown';
    slider.max = String(fullSpan());
    show(at ?? slider.valueAsNumber);
  };
  selectPlanet.pause = stop;
  return selectPlanet;
}

if (document.body.classList.contains('record')) connectClock(document.querySelector('.orbit-clock'));
