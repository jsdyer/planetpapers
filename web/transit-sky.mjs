// A deterministic illustration. Cache the texture so scrubbing only moves SVG.
function randomStream() {
  let seed = 1729;
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
}
function texture() {
  const random = randomStream();
  const grid = Float32Array.from({length: 65536}, random);
  const at = (x,y) => grid[(x & 255) + ((y & 255) << 8)];
  function noise(x,y) {
    const i = Math.floor(x), j = Math.floor(y);
    let u = x-i, v = y-j;
    u *= u*(3-2*u);
    v *= v*(3-2*v);
    return (1-v)*((1-u)*at(i,j)+u*at(i+1,j)) + v*((1-u)*at(i,j+1)+u*at(i+1,j+1));
  }
  const surface = document.createElement("canvas");
  surface.width = surface.height = 720;
  const ctx = surface.getContext("2d"), pixels = ctx.createImageData(720,720);
  for (let y=0; y<720; y++) for (let x=0; x<720; x++) {
    const d = Math.hypot(x-360,y-360)/300;
    if (d > 1.2) continue;
    const warp = 22*noise(x/54,y/54);
    const clouds = .36*noise((x+warp)/37,y/37) + .25*noise(x/11,(y+warp)/11)
      + .2*noise(x/4,y/4) + .12*noise(x/1.8,y/1.8) + .07*random();
    const rim = Math.exp(-Math.abs(d-1)*140);
    const heat = Math.max(0,Math.min(1,.6 + (clouds-.5)*2.25 - .32*d*d + .55*rim));
    const alpha = d<=1 ? 1 : Math.exp(-(d-1)*31) * Math.max(0,Math.min(1,(clouds-.38)*4+rim));
    const i = 4*(720*y+x);
    pixels.data[i] = 219+100*heat;
    pixels.data[i+1] = 55+206*heat;
    pixels.data[i+2] = 14+170*heat*heat;
    pixels.data[i+3] = 255*alpha;
  }
  ctx.putImageData(pixels,0,0);
  return surface;
}

export function makeSky(canvas) {
  const star = texture(), ctx = canvas.getContext("2d");
  ctx.scale(2,2);
  return (cy,r) => {
    const random = randomStream();
    const glow = ctx.createRadialGradient(300,cy,r*.8,300,cy,r*2.5);
    glow.addColorStop(0,"#ed752b");
    glow.addColorStop(.12,"#913b1b");
    glow.addColorStop(.3,"#40212b");
    glow.addColorStop(.6,"#17182e");
    glow.addColorStop(1,"#090f20");
    ctx.fillStyle = glow;
    ctx.fillRect(0,0,600,360);
    for (let i=0;i<290;i++) {
      const x=random()*600, y=random()*360, s=random()**5*1.4+.32;
      ctx.fillStyle = ["#c2d9ff","#ffe0b9","#fff"][i%3];
      ctx.globalAlpha = .3+.65*random();
      ctx.beginPath(); ctx.arc(x,y,s,0,Math.PI*2); ctx.fill();
      if (s>1.64) {
        ctx.fillRect(x-.45,y-5,.9,10);
        ctx.fillRect(x-4,y-.45,8,.9);
      }
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(star,300-1.2*r,cy-1.2*r,2.4*r,2.4*r);
  };
}
