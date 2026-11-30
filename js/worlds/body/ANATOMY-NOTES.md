# Body world: what it really looks like inside (build notes)

Research notes behind the v2 body upgrade. Each point says what it means for the build. Scale used in the ride: 1 m is about 7.5 µm (one red cell is about 1 m across).

## Route: hub and spoke
- Blood goes from the body through the right heart, the lungs and the left heart, then out to **one** organ bed and back through veins to the right heart. The ride's route graph (route.js) follows that.
- Liver: gut blood reaches the liver through the hepatic portal vein, then drains through the hepatic veins into the inferior vena cava. Simplified in the ride as SMA, villus capillaries, portal vein, sinusoids, hepatic vein.
- Veins join the IVC at three levels: iliac (legs and pelvis), renal, then hepatic, just below the right atrium. The SVC collects the jugular and subclavian (arm) veins.

## Ventricles
- The inner wall is covered in **trabeculae carneae**: irregular muscular ridges and bridges, lined with endocardium. They are coarser in the right ventricle than the left. Build: displaced ridge field on the heart wall, plus raised muscle columns that cross the wall.
- **Papillary muscles** are the largest trabeculae. The right ventricle has three (anterior, posterior, septal; the anterior is largest), and the left has two. **Chordae tendineae** run from their tips to the valve leaflets. They tighten in systole so the leaflets cannot swing back into the atrium. Build: thin white glossy cords fanning from the papillary tips to the leaflet edges.
- The **moderator band** (septomarginal trabecula) crosses the lower right ventricle from the septum to the base of the anterior papillary muscle. It carries part of the conduction system. Build: one thick muscle bridge across the right ventricle only.
- The left ventricle wall is much thicker than the right.
- Sources: [Kenhub, trabeculae carneae](https://www.kenhub.com/en/library/anatomy/trabeculae-carneae); [Wikipedia, trabeculae carneae](https://en.wikipedia.org/wiki/Trabeculae_carneae); [U. Minnesota Visible Heart Lab, RV papillary muscles](https://www.vhlab.umn.edu/atlas/right-ventricle/papillary-muscles/index.shtml); [Elsevier, right ventricle](https://www.elsevier.com/resources/anatomy/cardiovascular-system/heart-pericardium/right-ventricle/18325)

## Valves
- AV valves: the tricuspid has three leaflets and the mitral has two. The semilunar valves (pulmonary and aortic) each have three cusps. Leaflets are thin, fibrous and pale. Build: translucent pinkish-white leaflets that close with the beat ("lub" for the AV valves, "dub" for the semilunar valves).
- **Vein valves** are mostly bicuspid: two leaflets, each made of two endothelial layers around a thin connective-tissue core. Each leaflet sits in a dilated pocket of the vein wall (the valve sinus). They are most numerous low in the leg and become fewer toward the hip. Build: two-cusp pocket valves with a sinus bulge in the leg and arm veins. They open as you pass and drift partly shut behind you.
- Sources: [PMC3578722, venous/lymphatic valves](https://pmc.ncbi.nlm.nih.gov/articles/PMC3578722); [RJME, valvular segment of the leg veins](https://rjme.ro/archive/51/1/25/); [Springer, importance of valves](https://link.springer.com/doi/10.1007/s00018-012-1110-6)

## Arteries and veins
- Arteries have a smooth, glistening endothelium (intima), a thick muscular media and a fibrous adventitia. Build: smooth wet wall with faint longitudinal folds. The cut edge of each fork opening shows the three bands (pale intima, red-brown media, yellowish adventitia). This is artistic licence: a real bifurcation is lined continuously, so the layers are only seen in a cut section.
- Veins have thinner walls and sag into an oval cross-section, with a darker wine colour. Build: an oval ring profile and a darker, more translucent wall.

## Capillaries
- A capillary wall is one layer of flat endothelial cells, with the nucleus making a bulge. The lumen is about the width of a red cell, so cells pass in single file and fold (into "parachute" or "slipper" shapes). Build: a narrow tube with nucleus bumps, and a single-file train of cup-shaped red cells.
- Liver **sinusoids** have a highly fenestrated, sieve-like endothelium ("the liver sieve") with a patchy basal lamina, past plates of hepatocytes, and Kupffer cells (macrophages) lining them. [Elsevier, sinusoid](https://www.elsevier.com/resources/anatomy/hepatic-lobule/micro-anatomy/sinusoid/15748), [PMC3962122](https://pmc.ncbi.nlm.nih.gov/articles/PMC3962122)
- **Glomerulus**: a tuft of fenestrated capillary loops inside Bowman's capsule, wrapped by podocyte foot processes. [Springer review](https://link.springer.com/article/10.1186/2040-2384-2-14)
- **Brain**: the capillaries are continuous, non-fenestrated and sealed by tight junctions (the blood-brain barrier). Astrocyte end-feet cover almost all of the capillary surface (one EM reconstruction found about 0.3% left exposed). [PMC10872621](https://pmc.ncbi.nlm.nih.gov/articles/PMC10872621/), [Lecturio](https://www.lecturio.de/medical-courses/types-capillaries-nursing.lecture)
- **Lung**: thin translucent alveoli wrapped in a dense capillary mesh.

## Blood
- Red cells are biconcave discs (Evans-Fung profile), glossy and slightly translucent at the thin centre. White cells are larger and pale, and platelets are small and amber-white. Plasma is pale straw coloured.
- Real blood is opaque. As artistic licence, the ride uses a clear amber-red plasma haze that thickens with distance (fog), so you can see.

## Known simplifications (honest)
- One fork at the abdominal aorta stands in for three levels of branches (celiac/SMA, renal, iliac).
- The ride crosses the heart's chambers in about 100 m. Distances are set for comfort, not scale.
- The anatomy chart's route lines follow the drawn vessels by segment fraction, not true 3D projection.
