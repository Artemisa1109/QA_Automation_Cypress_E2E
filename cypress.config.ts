import { defineConfig } from 'cypress';

export default defineConfig({
  e2e: {

    baseUrl: 'https://localhost:44323', // <-- TU URL raíz
    specPattern: 'cypress/e2e/**/*.cy.ts',

    defaultCommandTimeout: 10000,
    requestTimeout: 20000,
    setupNodeEvents(on, config) {},
  },
});
