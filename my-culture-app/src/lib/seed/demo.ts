// Demo content for showing the site: six organisations with images, each
// with one certificate. Loaded with `npm run seed:demo`, removed with
// `npm run seed:demo -- --remove`.
//
// Everything here is fictional. Emails use the reserved `.example` and
// `example.com` domains so nothing can reach a real inbox, and no phone
// numbers are set. Images are served from public/demo/.

interface DemoCertificate {
  language: 'de' | 'en';
  color: 'green' | 'blue' | 'burgundy' | 'grey';
  introText: string;
  achievement: string;
  addition: string | null;
  signatures: { name: string; role: string }[];
  issuedDate: string;
  recipients: { name: string; email: string | null }[];
}

export interface DemoOrganization {
  name: string;
  email: string;
  description: string;
  city: string;
  image: string;
  certificate: DemoCertificate;
}

/** Image URLs of demo organisations start with this; used for removal. */
export const DEMO_IMAGE_PREFIX = '/demo/';

export const DEMO_ORGANIZATIONS: DemoOrganization[] = [
  {
    name: 'Berliner Kulturerbe-Zentrum',
    email: 'info@berlin-kulturerbe.example',
    description:
      'Bewahrung und Förderung deutscher Kulturtraditionen durch Bildungsprogramme, Workshops und Gemeinschaftsveranstaltungen. Wir verbinden Generationen durch gemeinsames Erbe und kulturelles Lernen.',
    city: 'Berlin',
    image: '/demo/berlin.webp',
    certificate: {
      language: 'de',
      color: 'green',
      introText: 'hat erfolgreich am Workshop-Programm teilgenommen',
      achievement: 'Kulturerbe-Botschafterin',
      addition: 'Sommerprogramm 2025, 40 Stunden',
      signatures: [{ name: 'Dr. Anna Weber', role: 'Leitung' }],
      issuedDate: '2025-08-30',
      recipients: [
        { name: 'Lena Hoffmann', email: 'lena.hoffmann@example.com' },
        { name: 'Jonas Becker', email: null },
      ],
    },
  },
  {
    name: 'Münchener Internationale Musikakademie',
    email: 'kontakt@muenchen-musik.example',
    description:
      'Förderung musikalischer Exzellenz und kulturellen Austauschs durch erstklassigen Unterricht, Aufführungen und multikulturelle Musikprogramme für Schüler aller Altersgruppen.',
    city: 'München',
    image: '/demo/muenchen.webp',
    certificate: {
      language: 'de',
      color: 'blue',
      introText: 'hat die Grundstufe Ensemblespiel mit Erfolg abgeschlossen',
      achievement: 'Ensemble-Grundstufe',
      addition: null,
      signatures: [
        { name: 'Markus Brandl', role: 'Akademieleitung' },
        { name: 'Sofia Rossi', role: 'Dozentin' },
      ],
      issuedDate: '2025-07-12',
      recipients: [{ name: 'Mia Schneider', email: null }],
    },
  },
  {
    name: 'Hamburger Zeitgenössisches Kunstkollektiv',
    email: 'hallo@hamburg-kunst.example',
    description:
      'Unterstützung aufstrebender und etablierter Künstler durch Ausstellungsräume, gemeinsame Projekte und Gemeinschaftsprogramme, die traditionelle und moderne Kunstformen verbinden.',
    city: 'Hamburg',
    image: '/demo/hamburg.webp',
    certificate: {
      language: 'en',
      color: 'burgundy',
      introText: 'has successfully contributed to the community art project',
      achievement: 'Community Artist',
      addition: 'Harbour Mural 2025',
      signatures: [{ name: 'Clara Jansen', role: 'Curator' }],
      issuedDate: '2025-09-20',
      recipients: [
        { name: 'Noah Fischer', email: 'noah.fischer@example.com' },
        { name: 'Emma Wagner', email: null },
        { name: 'Ali Yilmaz', email: null },
      ],
    },
  },
  {
    name: 'Kölner Gemeinschaftstheater',
    email: 'info@koeln-theater.example',
    description:
      'Schaffung inklusiver Theatererfahrungen, die unsere vielfältige Gemeinschaft durch Originalproduktionen, Bildungsworkshops und Jugendentwicklungsprogramme widerspiegeln.',
    city: 'Köln',
    image: '/demo/koeln.webp',
    certificate: {
      language: 'de',
      color: 'grey',
      introText: 'hat als Ensemblemitglied an der Jugendproduktion mitgewirkt',
      achievement: 'Jugendtheater-Ensemble',
      addition: 'Spielzeit 2024/25',
      signatures: [{ name: 'Petra Schmitz', role: 'Regie' }],
      issuedDate: '2025-06-28',
      recipients: [{ name: 'Leon Richter', email: null }],
    },
  },
  {
    name: 'Frankfurter Tanz- und Bewegungsstudio',
    email: 'studio@frankfurt-tanz.example',
    description:
      'Feier der kulturellen Vielfalt durch Tanzausbildung, professionelle Schulungen und Gemeinschaftsaufführungen, die traditionelle und zeitgenössische Bewegungskünste präsentieren.',
    city: 'Frankfurt am Main',
    image: '/demo/frankfurt.webp',
    certificate: {
      language: 'de',
      color: 'green',
      introText:
        'hat die Ausbildung zur Übungsleitung erfolgreich abgeschlossen',
      achievement: 'Übungsleitung Tanz',
      addition: null,
      signatures: [
        { name: 'Yara Haddad', role: 'Studioleitung' },
        { name: 'Tom Krüger', role: 'Prüfer' },
      ],
      issuedDate: '2025-05-17',
      recipients: [{ name: 'Hannah Wolf', email: 'hannah.wolf@example.com' }],
    },
  },
  {
    name: 'Stuttgarter Multikulturelles Zentrum',
    email: 'willkommen@stuttgart-zentrum.example',
    description:
      'Brücken zwischen Gemeinschaften bauen durch Sprachaustausch, Kulturfestivals, Integrationsprogramme und interkulturelle Dialoginitiativen.',
    city: 'Stuttgart',
    image: '/demo/stuttgart.webp',
    certificate: {
      language: 'de',
      color: 'blue',
      introText: 'hat sich ehrenamtlich beim Kulturfestival engagiert',
      achievement: 'Ehrenamt Kulturfestival',
      addition: 'Festival der Kulturen 2025',
      signatures: [{ name: 'Mehmet Demir', role: 'Vorstand' }],
      issuedDate: '2025-10-04',
      recipients: [
        { name: 'Sara Ahmadi', email: null },
        { name: 'Paul Neumann', email: null },
      ],
    },
  },
];
