# Review findings (December 2026)

Changes from the reviewer, security and mobile-view checks before the
handover. Screenshots from a production build at 1440x900 (desktop) and
375x667 (phone).

| File | What |
| --- | --- |
| `login-error-desktop.png`, `login-error-phone.png` | A failed login keeps the dialog open and says why, in the theme's error colour |
| `organization-load-error-desktop.png`, `organization-load-error-phone.png` | `/organization/<id>` when the API fails (forced here): a retry instead of "not found" |
| `dashboard-without-bell-desktop.png` | Dashboard header without the notification bell, which showed made-up notifications |

Not visible in the screenshots: logout ends the session on the server, a
login limit per email, the newsletter list shows sent and failed emails
("gesendet am …: 3 von 5, 2 fehlgeschlagen"), and a hidden heading on the
certificate page for screen readers.
