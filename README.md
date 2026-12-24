# lookinsidevr.com

Static site on GitHub Pages (branch v3-site until merged). Pages: `/`, seventeen ride pages (dinosaurs `?w=dino`, great pyramid `?w=pyramid`, garden, crystal cave, human body, tree, volcano, smartphone, ant colony, beehive, car engine, atom, hurricane, guinea pig home, ocean reef with Realistic `?w=reef` and Cartoon `?w=ocean`), `/credits/`, `/schools/`, `/mission/`, `/coming-soon/`, `/report-a-bug/`, `/for-ai-agents/`, `404.html`. Agent files: `llms.txt`, `llms-full.txt`, `robots.txt`, `sitemap.xml`, `.well-known/security.txt`.

## Security notes
- Every page has a Content-Security-Policy meta tag (script-src 'self', no inline scripts, object-src 'none', base-uri 'self', form-action 'none'; style-src allows 'unsafe-inline' because pages use small style attributes). Menu and school-form scripts live in `/s/` (`menu.js`, `lead.js`). Only `/schools/` allows `connect-src` and `form-action` to `https://clients.eyetoad.com` (Lead Net); every other page keeps `form-action 'none'`. Lead Net must list lookinsidevr.com and www.lookinsidevr.com as allowed sites on the server before live submissions work. Meta CSP cannot set frame-ancestors or HTTP headers (GitHub Pages limit).
- `_config.yml` excludes tools, notes (*.md), *.mjs, *.py and *.sh from the published site, and includes `.well-known` (Jekyll skips dot folders otherwise, so security.txt would 404). Jekyll globs in `exclude` need Jekyll 3.x on GitHub Pages; check the live site after publishing that `/tools/`, `/WORLD-API.md` and `/README.md` return 404 and `/play/` and `/js/` load.
- Not owned by the site pass: `play/index.html` has inline `<style>` and likely inline script; it has no CSP meta. Add one after the engine settles (needs style 'unsafe-inline' or hashes, and WebXR/WebGL need no extra sources).

## SEO target keywords (search volumes UNVERIFIED, no keyword tool was used)
- Home: "inside the human body VR", "virtual field trip VR", "free VR for kids", "WebXR education"
- /inside-a-garden/: inside a garden VR, bug VR for kids
- /inside-a-crystal-cave/: crystal cave VR, cave virtual field trip
- /human-body/: inside the human body VR, red blood cell VR
- /inside-a-tree/: inside a tree VR, how trees move water
- /inside-a-volcano/: inside a volcano VR, volcano virtual field trip
- /inside-a-smartphone/: inside a smartphone VR, how a phone works
- /inside-an-ant-colony/: ant colony VR, harvester ant
- /inside-a-beehive/: inside a beehive VR, honey bee hive
- /inside-a-car-engine/: inside a car engine VR, how a car engine works
- /inside-an-atom/: inside an atom VR, quantum physics for kids
- /inside-a-hurricane/: inside a hurricane VR, eye of a hurricane
- /inside-a-guinea-pig-home/: inside a guinea pig home VR, guinea pig facts for kids, how do wild guinea pigs live, do guinea pigs burrow
- /inside-the-ocean/: coral reef VR, inside the ocean VR, virtual scuba dive for kids, coral reef virtual field trip
- /for-ai-agents/: LookInsideVR facts for AI assistants (canonical and play URLs, how to cite)
- /schools/: virtual field trip VR for schools, WebXR classroom
- /mission/, /coming-soon/: brand and long-tail pages
Next step: check volumes and ranking chance with a real tool before more content is written.

## Coming-soon teaser facts and sources (checked 2026-11-30)
Blue whale (NOAA Fisheries):
- Largest animal ever to live; biggest reach ~110 ft, over 330,000 lb. https://www.fisheries.noaa.gov/species/blue-whale
- Heart ~400 lb ("weight of a studio piano"), ~60 gallons of blood per beat. https://www.fisheries.noaa.gov/feature-story/big-hearted-blue-whale . Other sources (Guinness, Britannica) say up to ~1,500 lb, so wording stays "about 400 pounds" with NOAA named. Recheck before the ride ships.
- Baleen works like a sieve; biggest may eat up to 6 tons of krill a day. https://www.fisheries.noaa.gov/species/blue-whale
- No blowhole fact is published yet: NOAA page did not give one. Source one before using.
Dinosaurs (National Park Service, https://www.nps.gov/subjects/fossils/what-makes-a-dinosaur-a-dinosaur.htm):
- Mesozoic Era 252 to 66 million years ago; birds evolved from small meat-eating dinosaurs; dinosaurs defined by upright limbs.
Old West (Kansas Historical Society, https://www.kansashistory.gov/p/the-chisholm-trail/12670):
- Chisholm Trail over 600 miles; an estimated 5 to 6 million cattle driven north from Texas; Dodge City last and most famous cattle town. These cover the cattle-drive era (1867 on); an 1880s-town-specific source (for example NPS or a state historical society) should be added before the ride is built.

## Claims to keep true
- "No analytics/tracking": checked by searching play/ and js/ for fetch, beacon, gtag, analytics; only local asset fetches found (2026-11-30).
- "Tested on Quest 3 at 90 FPS": only the ant world is measured (FPS 89 to 91, GPU 77 to 97 percent, per WORLD-API.md). The mission page says so. Re-measure other worlds before claiming more.
- Mission mode and "see yourself" copy assumes the v3 engine ships them.
- `/img/` holds original SVG drawings and screenshots of the rides. Screenshots of the garden, cave and Realistic ocean rides show openly licensed models and textures.
- Credits: every third-party model, texture and code library must appear on `/credits/`, built from `js/worlds/*/ASSET-CREDITS.md` and `js/worlds/*/*/ASSET-CREDITS.md` plus `/vendor/`. Update the page whenever those files change. Do not claim on any page that all art is original.

## Not possible on GitHub Pages (needs Cloudflare or an own host)
HTTP headers: Strict-Transport-Security (HSTS preload), X-Content-Type-Options, frame-ancestors / X-Frame-Options, Permissions-Policy, Referrer-Policy as a header (a meta tag is used), COOP/COEP. Custom 404 status codes and redirects are also limited.
