/// <reference types="cypress" />
Cypress.on('uncaught:exception', () => false);

describe('Plan Auditoría — Programación de Auditoría (flujo base)', () => {
  // ========= URL =========
  const PAGE_URL = '/PlanAuditoria' as const;

  // ========= Select2 / Inputs / Botones =========
  const UNIDAD_S2 = '#select2-unidadesNegocio-container' as const;
  const ANIO_IN   = '#anio' as const;
  const MES_S2    = '#select2-mes-container' as const;

  const BTN_BUSCAR = '#btnBuscar' as const;

  // ========= Calendario =========
  const CALENDAR = '#calendarioResultados' as const;
  const BTN_MES_ANTES = '[title="Mes antes"]' as const;
  const BTN_MES_SIG   = '[title="Mes siguiente"]' as const;

  // ========= Modal =========
  const BTN_PROGRAMAR = 'button[data-bs-target="#modalProgramarAuditoria"]' as const;
  const MODAL_ID      = '#modalProgramarAuditoria' as const;

  // ========= Data =========
  const ANIO_VALIDO = '2025';
  const UNIDAD_1: 'Kiosko' | 'Coca' = 'Kiosko';
  const MES_1 = 'Enero'; // ajusta si en tu front viene "ENERO" o "Enero"

  // ========= Helpers =========

  const select2Pick = (containerSelector: string, optionText: string) => {
    cy.get(containerSelector).scrollIntoView().click({ force: true });

    cy.get('.select2-results__options', { timeout: 15000 }).should('be.visible');

    cy.contains(
      '.select2-results__option',
      new RegExp(`^${escapeRegExp(optionText)}$`, 'i'),
      { timeout: 15000 }
    )
      .scrollIntoView()
      .click({ force: true });

    cy.get(containerSelector).should('contain', optionText);
  };

  const setAnio = (anio: string) => {
    cy.get(ANIO_IN).scrollIntoView().clear({ force: true }).type(anio, { force: true });
    cy.get(ANIO_IN).blur();
  };

  const clickBuscar = () => {
    cy.get(BTN_BUSCAR)
      .scrollIntoView()
      .should('be.visible')
      .and('not.be.disabled')
      .click({ force: true });
  };

  const assertCalendarVisible = () => {
    cy.get(CALENDAR, { timeout: 20000 }).should('exist').and('be.visible');
  };

  const openModalByButton = () => {
    cy.get(BTN_PROGRAMAR)
      .scrollIntoView()
      .should('be.visible')
      .click({ force: true });

    cy.get(MODAL_ID, { timeout: 15000 }).should('be.visible');
  };

  const calendarNextMonth = () => {
    cy.get(BTN_MES_SIG).scrollIntoView().should('be.visible').click({ force: true });
  };

  const calendarPrevMonth = () => {
    cy.get(BTN_MES_ANTES).scrollIntoView().should('be.visible').click({ force: true });
  };

  // ========= Setup =========
  before(() => {
    cy.session('login-kiosko', () => {
      cy.visit('/Login');
      cy.get<HTMLInputElement>('#correo').type('dsepulveda@ucol.mx', { log: false });
      cy.get<HTMLInputElement>('#password').type('12345678', { log: false });
      cy.get('#botonLogin').click();
      cy.url().should('include', '/Dashboard');
    });
  });

  beforeEach(() => {
    cy.visit(PAGE_URL);

    // por si redirige a login
    cy.location('pathname').then(path => {
      if (path.toLowerCase().includes('/login')) {
        cy.visit('/Login');
        cy.get<HTMLInputElement>('#correo').type('dsepulveda@ucol.mx', { log: false });
        cy.get<HTMLInputElement>('#password').type('12345678', { log: false });
        cy.get('#botonLogin').click();
        cy.visit(PAGE_URL);
      }
    });

    cy.url().should('include', PAGE_URL);
    cy.get(BTN_BUSCAR, { timeout: 20000 }).should('be.visible');
  });

  // =========================================================
  // ===============        FLUJO BASE        ================
  // =========================================================

  it('Filtra (Unidad + Año + Mes), habilita Buscar, muestra calendario y abre modal', () => {
    select2Pick(UNIDAD_S2, UNIDAD_1);
    setAnio(ANIO_VALIDO);
    select2Pick(MES_S2, MES_1);

    cy.get(BTN_BUSCAR).should('not.be.disabled');
    clickBuscar();

    assertCalendarVisible();

    // Opcional: navegación de calendario (si aplica)
    // calendarNextMonth();
    // calendarPrevMonth();

    openModalByButton();

    cy.wait(1200);
  });

  // =========================================================
  // ===============      NEGATIVOS BASE      ================
  // =========================================================

  it('No permite buscar si falta Año o Mes (botón sigue disabled)', () => {
    select2Pick(UNIDAD_S2, UNIDAD_1);

    cy.get(BTN_BUSCAR).should('be.disabled');

    setAnio(ANIO_VALIDO);
    cy.get(BTN_BUSCAR).should('be.disabled');

    cy.wait(800);
  });

  it('Año inválido: no habilita Buscar (ej: 202)', () => {
    select2Pick(UNIDAD_S2, UNIDAD_1);
    setAnio('202');
    select2Pick(MES_S2, MES_1);

    cy.get(BTN_BUSCAR).should('be.disabled');
    cy.wait(800);
  });
});

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
