const clock = document.querySelector('.orbit-clock');
if (clock) {
  const period = Number(clock.dataset.period);
  const slider = clock.querySelector('input');
  const planet = clock.querySelector('[data-clock-planet]');
  const earth = clock.querySelector('[data-clock-earth]');
  const elapsed = clock.querySelector('[data-clock-days]');
  const display = clock.querySelector('.orbit-display');
  const count = clock.querySelector('[data-clock-count]');
  const buttons = clock.querySelectorAll('[data-days]');
  const numbers = new Intl.NumberFormat('en', {maximumSignificantDigits: 4});
  const daysFormat = new Intl.NumberFormat('en', {maximumFractionDigits: 3});

  function show(days) {
    const planetTurns = days / period;
    const earthTurns = days / 365.25;
    planet.textContent = numbers.format(planetTurns);
    earth.textContent = numbers.format(earthTurns);
    count.textContent = planet.textContent;
    elapsed.textContent = daysFormat.format(days);
    slider.value = String(days);
    slider.setAttribute('aria-valuetext', elapsed.textContent + ' Earth days, ' + planet.textContent + ' planet orbits');
    display.style.setProperty('--planet-angle', (planetTurns % 1) * 360 + 'deg');
    display.style.setProperty('--earth-angle', (earthTurns % 1) * 360 + 'deg');
  }

  slider.addEventListener('input', () => show(slider.valueAsNumber));
  for (const button of buttons) {
    button.addEventListener('click', () => show(Number(button.dataset.days)));
  }
  clock.querySelector('.clock-controls').hidden = false;
}
