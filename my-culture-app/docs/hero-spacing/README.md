# Start page: space under the navbar, heading without hyphens

The hero used to be at least as tall as the window (`min-h-screen`) with
its content centred, so the space under the navbar grew with the window:
155px at 1440x900. It is now as tall as its content, with a fixed 64px
(`pt-16`) under the navbar on every screen. The empty band under the
buttons is gone as well.

On phones the heading broke as "Kul-tur": `globals.css` turns on automatic
hyphenation for all headings (for long words on 320px screens), and the
browser hyphenates wherever it fills a line. Every word of this heading
fits a 320px screen, so it has `hyphens-manual` and breaks between words.

| File | What |
| --- | --- |
| `hero-before-desktop.png`, `hero-before-phone.png` | Before (1440x900, 375x667) |
| `hero-after-desktop.png`, `hero-after-phone.png`, `hero-after-small-phone.png` | After (1440x900, 375x667, 320x568) |
