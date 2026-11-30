// Find targets for the v3 game layer: real parts the rider can spot by looking at them. Facts are sourced in FACTS-SOURCES.md.
// pos in layout units; parent = the set mesh the marker hangs on (so culled sets are not pickable); r = pick radius (layout units).
import { MEM, FRAME, ANT, SCREEN, BATT, rollInfo } from './layout.js';

export function TARGETS(B, spots, pick) {
  const P = (p, dy = 0.3) => p ? [p.x, p.H + dy, p.z] : null, ri = rollInfo();
  return [
    { tag: 'part', label: 'Capacitor', parent: 'board', pos: P(pick.cap), r: 1.6,
      fact: 'Capacitors store a little electric charge and let it out fast. They keep the power steady for the chips next to them.' },
    { tag: 'part', label: 'Resistor', parent: 'board', pos: P(pick.res), r: 1.4,
      fact: 'Resistors limit how much current flows. The tiny number printed on top is a code for their value.' },
    { tag: 'part', label: 'Tantalum capacitor', parent: 'board', pos: P(pick.tan), r: 3,
      fact: 'This orange block is a tantalum capacitor. The dark bar on top marks its plus side, so it must be put on the right way round.' },
    { tag: 'part', label: 'Quartz crystal', parent: 'board', pos: B.XT ? [B.XT.x, B.XT.h + 0.3, B.XT.z] : null, r: 3,
      fact: 'Inside this metal can, a sliver of quartz vibrates millions of times a second. That steady beat keeps the phone\'s clocks on time.' },
    { tag: 'part', label: 'Solder balls', parent: 'balls', pos: [15.5, 1.3, -14.5], r: 2.2,
      fact: 'Hundreds of tiny solder balls under the processor join it to the board. This kind of chip package is called a ball grid array.' },
    { tag: 'part', label: 'Metal shield can', parent: 'cans', pos: pick.can ? [pick.can.x, pick.can.h + 0.2, pick.can.z] : null, r: 5,
      fact: 'Metal shield cans cover radio chips so their signals do not disturb the parts around them.' },
    { tag: 'part', label: 'Bond wires', parent: 'memDies', pos: [MEM.x - MEM.sx / 2 + 1.8, MEM.stand + 4.6, MEM.z - MEM.sz / 2 + 5], r: 2.5,
      fact: 'Bond wires, often made of gold and thinner than a hair, connect each stacked memory chip to its package.' },
    { tag: 'part', label: 'Antenna gap', parent: 'frame', pos: [ANT.x, 10, FRAME.z], r: 3,
      fact: 'The plastic-filled gap cuts the metal frame into separate pieces, so parts of the frame can work as antennas.' },
    { tag: 'part', label: 'Camera lens', parent: 'lens', pos: spots.lens, r: 6,
      fact: 'A phone camera stacks several tiny lenses to focus light onto its image sensor, a chip covered in millions of light-sensing pixels.' },
    { tag: 'part', label: 'Flex cable', parent: 'flex', pos: spots.flex, r: 4,
      fact: 'A flex cable is thin plastic film with copper paths inside. It bends, so it can connect parts that sit apart.' },
    { tag: 'part', label: 'Subpixels', parent: 'screen', pos: [82, SCREEN.y + 0.2, 163], r: 3,
      fact: 'Each tiny glowing shape is one subpixel: red, green or blue. Together they make one pixel of the picture.' },
    { tag: 'power', label: 'Power inductor', parent: 'board', pos: P(pick.ind), r: 3,
      fact: 'Power inductors store energy in a magnetic field. Power circuits use them to turn the battery voltage into the lower voltages chips need.' },
    { tag: 'power', label: 'Battery connector', parent: 'board', pos: spots.connector, r: 5,
      fact: 'The battery plugs into the board here, through a flex cable and a tiny snap-on connector.' },
    { tag: 'power', label: 'Battery protection board', parent: 'pouch', pos: spots.pcm, r: 5,
      fact: 'This little circuit board watches the battery. It cuts the power if the battery is overcharged, drained too far or shorted.' },
    { tag: 'power', label: 'Electrode layers', parent: 'roll', pos: [BATT.x - 4, ri.slotY + 2.6, 52], r: 3,
      fact: 'A lithium-ion battery is made of long, thin sheets of electrodes and separator, rolled or stacked tightly together.' },
  ];
}
