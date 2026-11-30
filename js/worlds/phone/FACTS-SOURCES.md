# Inside a Smartphone: facts and sources

Every stop fact, quiz and find-target fact in `world.js` and `targets.js` is listed here with the reference used to check it (written 2026-11-30 from standard references; the links were not re-opened in this session, so spot-check them before publishing). Wording is kept conservative and kid-friendly. No brand names are used on parts.

Scale note: the ride is drawn at about 1.8 m per real millimetre (layout 3 units per mm, world scale 0.6), so the rider's eye is about 0.6 mm above the board. Part sizes follow real proportions: 0402 / 0603 / 1206 chip parts, a 12 x 12 mm processor package, 0.35-0.5 mm ball pitch.

## Stop facts

| Stop | Fact (short) | Source |
|---|---|---|
| 1 Board | Copper traces link the parts on a printed circuit board | Britannica, printed circuit: https://www.britannica.com/technology/printed-circuit |
| 1 | Electron drift speed in a wire is very slow (fractions of a millimetre per second) while the signal travels at a large fraction of light speed | HyperPhysics, Microscopic view of electric current (drift velocity): http://hyperphysics.phy-astr.gsu.edu/hbase/electric/miccur.html |
| 2 Processor | Recent phone processors have roughly 15 to 20 billion transistors | Manufacturer launch material for 2023-2024 flagship phone chips (published counts 16-19 billion); Britannica, microprocessor: https://www.britannica.com/technology/microprocessor |
| 2 | A transistor is a switch; on = 1, off = 0 | Britannica, transistor: https://www.britannica.com/technology/transistor |
| 2 | Clock speeds are measured in gigahertz (billions of cycles per second) | Britannica, hertz: https://www.britannica.com/science/hertz |
| 2 | More than a thousand transistors fit across a human hair (hair about 50-100 micrometres; transistor pitch tens of nanometres) | NIST/NNI, Size of the nanoscale: https://www.nano.gov/nanotech-101/what/nano-size |
| 3 Memory | Flash memory keeps data without power by trapping charge in cells; RAM is working memory | Britannica, flash memory: https://www.britannica.com/technology/flash-memory ; Britannica, RAM: https://www.britannica.com/technology/RAM |
| 3 | A byte is 8 bits | Britannica, byte: https://www.britannica.com/technology/byte |
| 4 Antenna | Phones use radio waves; radio waves travel at the speed of light (about 300,000 km/s) | NASA, Radio waves: https://science.nasa.gov/ems/05_radiowaves/ |
| 4 | GPS satellites orbit about 20,200 km (12,550 miles) up | GPS.gov, Space segment: https://www.gps.gov/systems/gps/space/ |
| 5 Screen | Pixels are made of red, green and blue subpixels; OLED subpixels make their own light and switch off for black | Britannica, OLED: https://www.britannica.com/technology/organic-light-emitting-diode |
| 5 | Touchscreens sense the small electric charge of a fingertip (capacitive) | Britannica, touch screen: https://www.britannica.com/technology/touch-screen |
| 6 Battery | Phones use lithium-ion batteries; ions move inside while electrons flow through the circuit; charging reverses it; capacity fades over cycles | US Department of Energy, How Lithium-ion Batteries Work: https://www.energy.gov/energysaver/articles/how-lithium-ion-batteries-work ; Battery University, BU-808: https://batteryuniversity.com/article/bu-808-how-to-prolong-lithium-based-batteries |

## Quizzes (one per stop)

| Stop | Question -> answer | Source |
|---|---|---|
| 1 | What carries signals between parts on a circuit board? -> Thin copper paths called traces | Britannica, printed circuit (above) |
| 2 | What is a transistor? -> A tiny on-off switch | Britannica, transistor (above) |
| 3 | Which memory keeps photos when the phone is off? -> Flash memory | Britannica, flash memory (above) |
| 4 | How does a phone send a message to a cell tower? -> With radio waves | NASA, Radio waves (above) |
| 5 | Which three colors of light mix to make every color on a screen? -> Red, green and blue | Britannica, OLED (above) |
| 6 | What moves through a lithium-ion battery while it powers the phone? -> Lithium ions | US DOE (above) |

## Find targets (`targets.js`)

| Target | Fact (short) | Source |
|---|---|---|
| Capacitor | Stores a little charge and releases it fast; keeps power steady for nearby chips (decoupling) | Britannica, capacitor: https://www.britannica.com/technology/capacitor |
| Resistor | Limits current; the printed number is a value code (for example 103 = 10 kilo-ohm) | Britannica, resistor: https://www.britannica.com/technology/resistor ; IEC 60062 marking codes (summary in any SMD resistor code table) |
| Tantalum capacitor | Polarized; the bar on the body marks the positive (anode) end | Manufacturer tantalum capacitor datasheets (polarity band = anode); Britannica, capacitor (above) |
| Quartz crystal | A quartz crystal vibrates at a steady frequency (millions of times a second for MHz crystals) to keep time | Britannica, quartz clock / crystal oscillator: https://www.britannica.com/technology/quartz-clock |
| Solder balls | A ball grid array package joins the chip to the board with a grid of solder balls | Britannica, integrated circuit packaging (BGA): https://www.britannica.com/technology/integrated-circuit |
| Metal shield can | Shields cover radio circuits to block electromagnetic interference | FCC/engineering texts on EMI shielding; Britannica, electromagnetic shielding: https://www.britannica.com/technology/shielding |
| Bond wires | Thin wires, often gold, about 15-50 micrometres thick, connect the chip pads to the package; human hair is about 50-100 micrometres | Britannica, integrated circuit (wire bonding): https://www.britannica.com/technology/integrated-circuit ; NNI nano size page (above) |
| Antenna gap | Gaps filled with plastic split a metal phone frame into separate antenna sections | FCC equipment authorization photos of metal-frame phones show the split bands; general antenna design texts (UNVERIFIED by link in this session) |
| Camera lens | Phone cameras stack several small lens elements to focus light on an image sensor with millions of pixels | Britannica, digital camera / image sensor: https://www.britannica.com/technology/digital-camera |
| Flex cable | Flexible printed circuits are thin plastic (polyimide) film with copper conductors and can bend | Britannica, printed circuit (flexible circuits) (above) |
| Subpixels | Each pixel is red, green and blue subpixels | Britannica, OLED (above) |
| Power inductor | Stores energy in a magnetic field; switching power converters use inductors to change voltage | Britannica, inductance: https://www.britannica.com/science/inductance ; Texas Instruments, Basic calculation of a buck converter's power stage (SLVA477): https://www.ti.com/lit/an/slva477b/slva477b.pdf |
| Battery connector | The battery connects to the main board through a flex cable and a board-to-board connector | Teardown photos of phones (common construction; UNVERIFIED by link in this session) |
| Battery protection board | Lithium-ion packs have a protection circuit against overcharge, over-discharge and short circuit | Battery University, BU-304b Making Lithium-ion Safe: https://batteryuniversity.com/article/bu-304b-making-lithium-ion-safe |
| Electrode layers | Li-ion cells are long sheets of anode, cathode and separator, wound or stacked | Battery University, BU-301a Types of Battery Cells: https://batteryuniversity.com/article/bu-301a-types-of-battery-cells |
