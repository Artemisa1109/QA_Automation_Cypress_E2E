/// <reference types="cypress" />
Cypress.on('uncaught:exception', () => false);

describe('Reporte de cumplimiento de acciones correctivas — Filtros', () => {
  // ========= RUTA =========
  const PAGE_URL = '/CreacionReporteCumplimientoAccionesCorrectivas';

  // ========= ENDPOINTS =========
  const EP_TABLA =
    '**/CreacionReporteCumplimientoAccionesCorrectivas/CreacionReporteCumplimientoAccionesCorrectivasTabla*';
  const EP_EXPORT =
    '**/CreacionReporteCumplimientoAccionesCorrectivas/CreacionReporteCumplimientoAccionesCorrectivasGenerarDataExcel*';

  // ========= FILTROS =========
  const UNIDAD = '#unidadesNegocio';
  const ANIO = '#anio';
  const MES = '#mes';
  const PROCESO = '#idProceso';
  const PROCEDIMIENTO = '#procedimiento';

  const BTN_BUSCAR = '#btnBuscar';
  const BTN_EXPORTAR = '#btnExportar';

  // ========= TABLA =========
  const TABLE_SELECTOR = 'table';

  // ========= HELPERS =========

  const login = () => {
    cy.session('login-kiosko', () => {
      cy.visit('/Login');
      cy.get('#correo').type('dsepulveda@ucol.mx', { log: false });
      cy.get('#password').type('12345678', { log: false });
      cy.get('#botonLogin').click();
      cy.url().should('include', '/Dashboard');
    });
  };

  const visitarModulo = () => {
    cy.visit(PAGE_URL);
    cy.url().should('include', PAGE_URL);
    cy.get(BTN_BUSCAR, { timeout: 20000 }).should('be.visible');
  };

  const selectFirstValidOption = (selector: string) => {
    cy.get<HTMLSelectElement>(selector).then($sel => {
      const el = $sel[0];
      const option = Array.from(el.options).find(
        o => o.value && o.value.trim() !== ''
      );
      if (option) {
        cy.wrap(el).select(option.value, { force: true });
      }
    });
  };

  const buscar = () => {
    cy.get(BTN_BUSCAR)
      .scrollIntoView()
      .should('be.visible')
      .click({ force: true });
    cy.wait('@tabla');
  };

  /** 🔹 OPCIÓN B: tabla existe + (0 filas o mensaje) */
  const validarTablaOpcionB = () => {
    cy.get(TABLE_SELECTOR, { timeout: 10000 }).should('exist');

    cy.get(`${TABLE_SELECTOR} tbody`).then($tbody => {
      const rows = $tbody.find('tr');
      const text = $tbody.text().toLowerCase();

      const hasNoResultsMsg = text.includes('no se encontraron resultados');
      const hasNoRows = rows.length === 0;

      expect(
        hasNoResultsMsg || hasNoRows,
        'Debe mostrar mensaje sin resultados o no tener filas'
      ).to.eq(true);
    });
  };

  // ========= SETUP =========
  before(() => {
    login();
  });

  beforeEach(() => {
    cy.intercept('GET', EP_TABLA).as('tabla');
    cy.intercept('GET', EP_EXPORT).as('exportar');
    visitarModulo();
  });

  // =========================================================
  // ===============           TESTS           ===============
  // =========================================================

  it('Búsqueda sin filtros muestra tabla o mensaje sin resultados', () => {
    buscar();
    validarTablaOpcionB();
  });

  it('Búsqueda con filtros válidos (unidad + año) responde correctamente', () => {
    selectFirstValidOption(UNIDAD);
    cy.get(ANIO).clear().type('2025');

    buscar();
    validarTablaOpcionB();
  });

  it('Búsqueda con filtros completos (unidad, año, mes, proceso)', () => {
    selectFirstValidOption(UNIDAD);
    cy.get(ANIO).clear().type('2025');
    selectFirstValidOption(MES);
    selectFirstValidOption(PROCESO);
    selectFirstValidOption(PROCEDIMIENTO);

    buscar();
    validarTablaOpcionB();
  });

  it('Permite exportar a Excel aunque no existan resultados', () => {
    cy.get(ANIO).clear().type('1900'); // año improbable

    buscar();

    cy.get(BTN_EXPORTAR)
      .scrollIntoView()
      .should('be.visible')
      .click({ force: true });

    cy.wait('@exportar')
      .its('response.statusCode')
      .should('be.oneOf', [200, 201, 204]);
  });
});
