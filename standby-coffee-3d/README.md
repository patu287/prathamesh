# Stand By Coffee — 3D Interactive Showcase

Interactive WebGL **Three.js + GSAP** edition of the Stand By Coffee website (Pali Hill, Bandra West & Kakad Estate, Worli — Mumbai), built from **Concept Mockup 02** (`mockups/02-hero-slider-3d.png`) inside a separate folder so the editorial version in `../standby-coffee/` remains untouched.

## Quick Start

```bash
cd standby-coffee-3d
npm install
npm run dev      # http://localhost:5174
npm run build    # outputs to dist/
npm run preview  # previews dist/ on :4174
```

## Highlights
- **5 Custom Procedural 3D Three.js PBR Drinks** with `RoomEnvironment` studio reflections & exact `STAND BY C══OFFEE` wrapped logos:
  1. **Coconut Matcha Cloud** — clear iced cup, marbled matcha/coconut liquid, condensation beads, flat lid, straw, cracked coconut chunks, ice cubes, emerald splash ribbons & tea leaves.
  2. **House Cold Coffee** — marbled espresso-milk iced cup, roasted coffee beans, caramel splash ribbons & ice.
  3. **House Blend Latte** — deep petrol `#072A3D` stoneware tulip mug, rosetta latte art foam, saucer, rising animated steam wisps & cinnamon quills.
  4. **Spanish Bom Bon** — 20-rib vertical-fluted clear glass tumbler, 3-tier layered condensed milk / espresso / crema, golden honey swirls & beans.
  5. **SLN 9 Nitro Cold Brew Can** — slim 250ml brushed-aluminum can with sculpted pull-tab, estate passport back label, condensation beads & nitrogen bubbles.
- **Full-Screen Radial Wave Color Washes** (`◄ / ►` ripple arrows, bottom 5-drink pill dock, keyboard arrows), **360° drag-to-spin** with momentum & live degree readout, and **Pop Splash** burst (double-tap the cup or click *Pop Splash*).
- **Curated Café Sections Below:** Backlit counter lightbox marquee, 3D-tilt Flavour Deck, Chikmagalur SLN 9 Bean Passport + 4-method Brew Lab + Remote Work guide, 35-item searchable Menu (dedicated real dish photos only), Bandra/Worli outlet switcher with live IST status, real photo strip + lightbox, and a **WhatsApp-ready `My Table` shortlist drawer**.

## Updating Menu Prices
All editable sample `₹` prices and outlet metadata live in **`src/data/cafeData.js`**.
