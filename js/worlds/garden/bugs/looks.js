// Surface settings per animal. grain = noise tiles per metre of model (1 m of model = 100 m in the world).
export const LOOKS = {
  'red-wood-ant': { mat: { grain: 500, grainAmt: .16, env: 1.14, rim: .5, sss: 0x7a2c10, wrap: .3 }, radius: 1.4 },
  'black-garden-ant': { mat: { grain: 900, grainAmt: .2, env: 1.18, rim: .5, color: 0xffffff }, radius: 1 },
  'pill-woodlouse': { mat: { grain: 420, grainAmt: .16, env: 0.78, rim: .2 }, radius: 1.5 },
  'seven-spot': { mat: { grain: 420, grainAmt: .06, env: 0.99, rough: .95 }, radius: 1.4 },
  'green-peach-aphid': { mat: { grain: 1400, grainAmt: .05, env: 0.57, sss: 0x9fbf50, wrap: .25 }, radius: 1 },
  'garden-snail': { mat: { grain: 170, grainAmt: .10, env: 0.93, rough: .8, sss: 0x6a5038, wrap: .25, color: 0xffffff }, radius: 6 },
  'larva-small-white': { mat: { grain: 380, grainAmt: .12, env: 0.55, sss: 0xb8d860, wrap: .3 }, radius: 3 },
  'cross-orbweaver': { mat: { grain: 420, grainAmt: .22, env: 0.72, rim: .6, wrap: .1 }, fur: { len: .00035, dens: 9000, layers: 6 }, radius: 3.5 },
  'white-tailed-bumblebee': { mat: { grain: 500, grainAmt: .15, env: 0.72, rim: .5 }, fur: { len: .0016, dens: 7000, layers: 11, mat: { rim: 1.1, wrap: .25, env: 0.40 } }, wing: { alpha: .85 }, radius: 2.4 },
  'painted-lady': { mat: { grain: 700, grainAmt: .12, env: 0.47, sss: 0xd0a070, rim: .3, wrap: .1 }, radius: 5 },
  'monarch': { mat: { grain: 700, grainAmt: .12, env: 0.47, sss: 0xffc080, rim: .3, wrap: .35 }, radius: 7 },
  'marmalade-hoverfly': { mat: { sss: 0x9a6a30, wrap: .35, grain: 700, grainAmt: .12, env: 0.87, rim: .3 }, wing: { alpha: .9 }, radius: 2 },
  'violet-ground-beetle': { mat: { grain: 300, grainAmt: .12, env: 1.25 }, radius: 3.5 },
  'common-toad': { mat: { bump: .4, grain: 120, grainAmt: .14, env: 0.55, wrap: .1, rough: .95 }, radius: 11 },
  'dragonfly': { mat: { grain: 300, grainAmt: .1, env: 0.87 }, wing: { alpha: .8 }, radius: 7 },
};
