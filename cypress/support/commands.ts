/// <reference types="cypress" />
import '@4tw/cypress-drag-drop'
declare global {
  
  namespace Cypress {
    interface Chainable {
      loginKiosko(user?: string, pass?: string): Chainable<void>;
      goToTipoDocumento(): Chainable<void>;
      openNuevoTipoDocumentoModal(): Chainable<void>;
      saveTipoDocumento(nombre: string, codigo: string): Chainable<void>;
    }
  }
}

// --- Implementaciones ---
Cypress.Commands.add("loginKiosko", (user = "dsepulveda@ucol.mx", pass = "12345678") => {
  cy.visit("/Login");
  cy.get("#correo").type(user);
  cy.get("#password").type(pass);
  cy.get("#botonLogin").click();
});

Cypress.Commands.add("goToTipoDocumento", () => {
  cy.contains("button", "Menú").click();
  cy.contains("span", "Catálogos").click();
  cy.contains("span", "Catalogo de Tipo Documento").click();
});

Cypress.Commands.add("openNuevoTipoDocumentoModal", () => {
  cy.get('button[data-bs-target="#modalTipoDocumento"]').click();
  cy.get("#modalTipoDocumento").as("modal").should("be.visible");
});

Cypress.Commands.add("saveTipoDocumento", (nombre: string, codigo: string) => {
  cy.get<HTMLInputElement>("#nombreTipoDocumento").clear().type(nombre);
  cy.get<HTMLInputElement>("#codigoTipoDocumento").clear().type(codigo);
  cy.get("#btnGuardar").click();
});





export {};
