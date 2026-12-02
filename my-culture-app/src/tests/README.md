# UI tests

Vitest project `ui` (jsdom) with React Testing Library. API tests are in
`tests/` (project `api`, Node), end-to-end tests in `e2e/` (Playwright).

```
src/tests/
├── setup.js                          global setup and browser mocks
├── Pagination.test.jsx               page buttons of the dashboard lists
├── validation.test.jsx               form schemas in src/utils/validation.js
├── components/
│   ├── CertificateDesign.test.jsx    certificate fields, languages, colours
│   └── NewsletterSignup.test.jsx     footer sign-up form
└── services/
    └── notificationService.test.js   client for the dashboard notification panel
```

```bash
npm test -- --run --project ui     # only these tests
npm run test:coverage -- --run     # all Vitest tests with coverage
```

Every test that is here runs and must pass; there are no skipped tests.
