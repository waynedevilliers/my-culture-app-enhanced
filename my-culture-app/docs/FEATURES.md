# Features

A plain overview of what the app does, page by page, for developers new to
the project. For setup, configuration, security details and deployment, see
[`../README.md`](../README.md).

## In one paragraph

The app is the platform of Culture Academy e. V. (grow). Visitors browse
published cultural organisations and can apply to join through a form.
Organisations issue certificates to their members; each member gets a
private link to their certificate, which can be printed or saved as PDF and
turned off again at any time. Everything is managed in an admin dashboard.
There are no public user accounts: only admins log in.

## Current state on production

- **Coming-soon mode is on.** Production (https://my-culture-app.vercel.app)
  shows only a holding page with the grow logo, a short note and the contact
  email. Impressum and Datenschutz stay reachable, and the API answers 503.
  The full site runs locally and on preview deployments.
- **The newsletter is switched off.** The code is in place and tested, but
  the footer sign-up is hidden and sign-ups are refused. It stays off until
  email works and the Datenschutzerklärung has a newsletter section.
- **Email is not working yet** (the SMTP login is refused). Set-password and
  certificate links can be copied from the dashboard instead. Newsletter
  confirmation and sending need working SMTP.

## Roles

| Role | Who | Can |
| --- | --- | --- |
| Visitor | Anyone, no account | Browse organisations, apply through Join us, open a certificate with its private link |
| Organisation admin (`ADMIN`) | One person per organisation, optional | Their own organisation only: edit it (except name and publication), issue and manage its certificates, see its users |
| Super admin (`SUPER_ADMIN`) | grow | Everything: all organisations, applications, certificates, users, roles and the newsletter |

An organisation does not need its own admin; without one, grow manages it.
Roles are read from the database on every request, so a change takes effect
immediately.

## Public website

All public pages are in German first, with English as the second language
(language switch in the menu). The site always starts in German; the
choice is not kept after a reload.

### Homepage (`/`)

- A hero section with the title, a short introduction, three figures
  (certificates, organisations, members) and two buttons: "explore
  organisations" scrolls down, "get started" opens Join us.
- Below it, the list of published organisations as cards.
- The three figures in the hero are fixed numbers in the code, not counted
  from the database.

### Header and footer

- **Header:** the grow logo centred above a sticky menu (Home,
  Organisations, Join us, language switch, Login). Once the big logo has
  scrolled away, a small logo appears in the menu bar. On phones the menu
  opens as a drawer.
- **Logged in:** the Login button becomes a round button with the admin's
  initials, with links to the profile, the dashboard and logout.
- **Footer:** contact email and phone, social media links, newsletter
  sign-up (hidden while the newsletter is off), copyright, Impressum and
  Datenschutz.

### Organisations (`/organizations`)

The list of every approved and published organisation, as cards with image,
name and short description. Only public fields are returned; applicant
details are never sent to visitors.

### Organisation page (`/organization/<id>`)

The organisation's image, name, description and contact details (website,
email, phone). The quick figures, the programme cards and the "recent
activity" list on this page are fixed placeholder text, the same for every
organisation.

### Join us (`/join-us`)

The application form for new organisations: name, type, description,
address, contact person, email, phone, website, founding year, member count,
programmes, goals, additional information and an optional image. A checkbox
"we have our own admin" asks for the admin's name and email. Errors are
shown next to each field.

The application is saved as pending and unpublished; a super admin then
approves or rejects it in the dashboard. Submitting sends no email. When a
super admin approves or rejects it, the organisation is emailed (a
rejection with the notes), once SMTP works.

### Certificate page (`/certificates/<code>`)

The page a certificate recipient opens with their private link. It shows
the certificate and a button to print it or save it as PDF (one A4
landscape page). The code is random, so links cannot be guessed; the page is
not indexed by search engines. A turned-off link shows "Zertifikat nicht
verfügbar / Certificate not available"; an unknown code is a 404.

### Login, set password and profile

- **Login** is a dialog opened from the menu. Only admins and super admins
  can log in; any other account gets the same answer as a wrong password.
  A failed login keeps the dialog open and says why (wrong email or
  password, too many attempts, no connection).
- **Logout** ends the session on the server as well: a copied login token
  stops working at once. It also logs out the account's other devices.
  If the server cannot be reached, the browser still logs out and a message
  says the server logout failed: changing the password ends all sessions.
- **Set password** (`/set-password`): new organisation admins get a one-time
  link (valid 48 hours) to choose their password.
- **Profile** (`/profile`, logged in): change name and email, and change the
  password. Changing the password logs out every other session.

### Newsletter pages

`/newsletter/confirm/<token>` and `/newsletter/unsubscribe/<token>` are the
pages behind the links in newsletter emails. Each has a button, so mail
scanners that open links do not confirm or unsubscribe anyone. Unsubscribing
keeps working while the newsletter is off.

### Impressum and Datenschutz

The official texts of Culture Academy e. V. (`/impressum`, `/datenschutz`).
The Datenschutzerklärung still needs the owner's review: it does not yet
mention the newsletter or the current hosting.

## Admin dashboard (`/dashboard`)

Opened from the initials button after logging in. The menu on the left
shows only what the logged-in role may use.

| Menu | Organisation admin | Super admin |
| --- | --- | --- |
| Start | yes | yes |
| Organisations > Overview | own organisation | all |
| Organisations > Applications | no | yes |
| Organisations > New organisation | no | yes |
| Certificates > Overview, Create certificate | own organisation | all |
| Newsletter > Overview, New newsletter, Subscribers | no | yes |
| Users | own organisation | all, with edit and delete |
| Help | yes | yes |

The API checks the same rules again, so hiding a menu entry is never the
only protection.

### Start

The grow logo and the number of users.

### Organisations

- **Overview:** search, the published flag and "edit" for each
  organisation. Super admins also get a toggle to publish or unpublish,
  "delete", and "Admin" to give the organisation an admin of its own.
- **Applications** (super admin): the Join us applications with counts
  (total, pending, approved). Approving publishes the organisation and, if
  it asked for its own admin, creates that admin's account and a set-password
  link. The link is emailed when email works; otherwise it is shown with a
  copy button. Approving and rejecting also email the organisation (its
  own email, else the admin's); a rejection includes the notes.
- **New organisation** (super admin): create an organisation directly; it is
  approved at once.

### Certificates

- **Overview:** all certificates (super admin) or those of the own
  organisation, with search. For each: show the recipients and their links,
  send by email, delete.
- **Recipients dialog:** each recipient's private link with a copy button,
  send again, and "Deaktivieren" to turn one link off (and on again).
- **Create certificate:** organisation (super admins choose one), language
  (German or English), colour (green, blue, burgundy or grey), intro text,
  achievement, addition, one to three signatures, issue date and the
  recipients (name, email optional). A live preview shows the certificate as
  it will look. Organisations without a logo get the grow logo.

The design is Christian's LaTeX certificate rebuilt in HTML and CSS.

### Newsletter (super admin, switched off)

- **Switch:** turns the whole newsletter on and off, at once and without a
  redeploy. Off by default; it is off on production now.
- **Overview:** each newsletter with its status (draft, sending with
  progress, sent on a date with how many emails went out and how many
  failed, interrupted) and the actions that fit: edit, delete, "Test an
  mich", send, resume, copy.
- **New newsletter / edit:** a subject and a block editor (text, headings,
  lists, images, links).
- **Test an mich:** sends the newsletter only to the logged-in super admin.
- **Send:** goes to every confirmed subscriber in batches of 10, with
  progress in the dashboard; the page must stay open, and "weiter senden"
  continues where it stopped. A sent newsletter cannot be edited again;
  "kopieren" makes a new draft from it.
- **Subscribers:** search, number of confirmed subscribers, delete.

Sign-up uses double opt-in: the address only receives newsletters after
clicking the link in the confirmation email. Every newsletter email has an
unsubscribe link and a one-click unsubscribe header.

### Users

The admin accounts. Super admins can edit name, email and role, and delete
accounts; they cannot remove their own super admin role or delete
themselves. Organisation admins only see the users of their organisation.

### Help and calendar

Placeholders. Help shows only its title. `/dashboard/calendar` exists but
has no menu entry; events, locations and categories are hidden for now
(the old code is in the git tag `legacy-final`, `legacy/my-culture-frontend`;
their tables were removed from the schema).

## Emails the app sends

All emails need working SMTP. Without it, nothing is sent and the app keeps
working.

| Email | When | Without SMTP |
| --- | --- | --- |
| Set-password link | An organisation gets its own admin | Link shown in the dashboard to copy |
| Application approved / rejected | A super admin decides a Join us application; sent to the organisation's email, else the admin's | Not sent |
| Certificate link | "Senden" on a certificate or recipient | Links shown in the dashboard to copy |
| Newsletter confirmation | Someone signs up in the footer | Sign-up cannot be confirmed |
| Newsletter | "senden" or "Test an mich" | Sending is refused with a message |

## Protection, in short

- Login tokens are checked on every API request, and the role comes from
  the database.
- Organisation admins only ever see their own organisation's data; anything
  else is refused (403) or answers 404.
- All API input is validated with Zod.
- Rate limits on login, Join us, set password and newsletter sign-up
  (counters in PostgreSQL).
- Security headers on every response; uploads are checked by their content.
- Logs never contain names, email addresses or tokens.

Details: the "Security headers and rate limits" and "Access rules" sections
of the [README](../README.md).

## When something goes wrong

- Unknown addresses show a 404 page; a page that fails shows an error page
  with "Erneut versuchen". Both have the grow logo, a link to the start
  page and the contact email, in German or English.
- If the organisations cannot be loaded, the list says so and offers a
  retry instead of looking empty. An organisation's own page does the same;
  "not found" appears only for an organisation that really does not exist.
- Dashboard messages are translated and say what to do (log in again,
  check the entries, email already used …). Server errors add a
  "Fehler-Nr." that leads the developer to the log line.

Details: README, "Errors: what users see, what developers get".

## Not built yet, or placeholder

- Events, locations, categories and the calendar (hidden).
- The figures on the homepage and the organisation page, and the programme
  and activity cards on the organisation page (fixed text).
- The Help page (empty).
- No confirmation email when a Join us application is submitted.
- Colour contrast: the brand orange and some grey text are below WCAG AA in
  places; changing them is a design decision for the owner.

## Where the code is

| Feature | Pages | Logic and API |
| --- | --- | --- |
| Homepage, organisations | `src/views/Landing.jsx`, `Organizations.jsx`, `OrganizationDetails.jsx` | `src/app/api/organizations/` |
| Join us | `src/views/JoinUs.jsx` | `api/organizations/apply`, `src/lib/schemas/organization.ts` |
| Login, profile, set password | `src/components/login/`, `src/views/Profile.jsx`, `SetPassword.jsx` | `api/auth/`, `api/users/`, `src/lib/session.ts`, `src/proxy.ts` |
| Dashboard | `src/app/dashboard/`, `src/views/admin/`, `src/components/admin/` | `src/lib/authz.ts` |
| Certificates | `src/components/certificate/`, `src/app/certificates/[code]/` | `api/certificates/`, `src/lib/certificates.ts` |
| Newsletter | `src/components/newsletter/`, `src/views/NewsletterAction.jsx` | `api/newsletter/`, `api/newsletters/`, `api/subscribers/`, `src/lib/newsletter*.ts` |
| Coming-soon mode | `src/app/coming-soon/` | `src/lib/site-mode.ts`, `src/proxy.ts` |
| Texts (de, en) | `src/i18n/locales/` | |
