# Error and 404 pages, load errors

Screenshots at 1440x900 (desktop) and 375x667 (phone), taken from a
production build.

| File | What |
| --- | --- |
| `404-desktop.png`, `404-phone.png` | Unknown address (`src/app/not-found.tsx`) |
| `error-page-desktop.png`, `error-page-phone.png` | A page that fails while rendering (`src/app/error.tsx`); forced here with a broken API answer. Errors from the server also show "Fehlercode: …" under the contact line. |
| `organizations-load-error-desktop.png`, `organizations-load-error-phone.png` | `/organizations` when the API fails; the start page section looks the same |

Layout of the coming-soon page: grow logo, heading in the theme colour,
short text, buttons in the theme style, contact email. No new colours or
fonts.
