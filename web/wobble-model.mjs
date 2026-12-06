// Circular two-body orbit. Use nominal solar and terrestrial mass parameters
// (m³/s²) so that no separate value of the gravitational constant is needed.
const SUN = 1.3271244e20, EARTH = 3.986004e14, AU = 149597870700;
const tau = 2*Math.PI;
export function orbit(earthMasses, days, inclination, parsecs) {
  const planet = EARTH*earthMasses, total = SUN+planet;
  const omega = tau/(days*86400);
  const separation = Math.cbrt(total/(omega*omega));
  const radius = separation*planet/total;
  const tilt = inclination*Math.PI/180;
  return {
    radius, speed:omega*radius, amplitude:omega*radius*Math.sin(tilt),
    angular:radius/AU/parsecs*1e6,
    flatten:inclination===90 ? 0 : Math.cos(tilt)
  };
}

// The observer lies towards the bottom of the overhead drawing, lifted
// above the plane for inclined views. Positive radial velocity means receding.
export function sample(model,t) {
  const angle=t*tau;
  const clean = n => Math.abs(n)<1e-14 ? 0 : n;
  const x=clean(Math.cos(angle)), y=clean(Math.sin(angle));
  return {x,y,velocity:-model.amplitude*x, east:model.angular*x,
    north:-model.angular*y*model.flatten};
}

// First-order Doppler shift. The frequency change has the opposite sign
// to the wavelength change. With wavelength in metres, v / wavelength is Hz.
export function shiftMHz(velocity, wavelength=550) {
  return -velocity*1000/wavelength;
}

// One microarcsecond in radians, projected at the mean lunar distance.
export function lunarWidthMm(microarcseconds) {
  return 384400e6*Math.tan(microarcseconds*Math.PI/(180*3600*1e6));
}

export function shiftNm(velocity, wavelength=550) {
  return wavelength*velocity/299792458;
}
