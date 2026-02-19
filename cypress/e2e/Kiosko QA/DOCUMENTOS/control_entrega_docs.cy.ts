/// <reference types="cypress" />
Cypress.on('uncaught:exception', () => false);

describe('Creación / Control de Entrega de Documentos — Búsquedas y exportación', () => {
  // ========= Rutas & Endpoints =========
  const PAGE_URL  = '/CreacionControlEntregaDocumentos' as const;
  const EP_SEARCH = '**/CreacionControlEntregaDocumentos/ObtenerCatalogoParcial' as const;
  const EP_EXPORT = '**/CreacionControlEntregaDocumentos/CreacionControlEntregaDocumentosExportar*' as const; // ajusta si cambia

  // ========= Selectores =========
  const UNIDAD_SEL      = '#unidadesNegocio' as const;
  const ANIO_INPUT      = '#anio' as const;
  const MES_SEL         = '#mes' as const;
  const SOLICITANTE_SEL = '#nombreSolicitante' as const;
  const ATENDIO_SEL     = '#nombreAtendio' as const;
  const PROCESO_SEL     = '#procesoVinculado' as const;
  const ESTATUS_SEL     = '#estatus' as const;

  const BTN_BUSCAR      = '#btnBuscar' as const;
  const BTN_EXPORTAR    = '#btnExportar' as const;

  const TABLA_CONTAINER = '#tablasTabContent' as const;

  // ========= Textos de opciones "limpiar filtro" =========
  const OPT_UNIDAD_TODAS      = 'Todas las unidades';
  const OPT_MES_TODOS         = 'Todos los meses';
  const OPT_SOLIC_TODOS       = 'Todos los solicitantes';
  const OPT_ATENDIO_TODOS     = 'todos los que atienden';
  const OPT_PROCESO_TODOS     = 'Todos los procesos';
  const OPT_ESTATUS_TODOS     = 'Todos los status';

  const RUN = Date.now().toString().slice(-6);

  // ========= Helpers =========

  /** Selecciona una opción de un select por texto visible, si existe */
  const selectByTextIfExists = (selector: string, text: string) => {
    cy.get(selector).then($sel => {
      const el = $sel[0] as HTMLSelectElement;
      const opt = Array.from(el.options).find(o => o.text.trim() === text);
      if (opt) {
        cy.wrap(el).select(opt.value, { force: true });
      }
    });
  };

  /** Limpia todos los filtros usando las opciones "Todos..." */
  const limpiarFiltros = () => {
    selectByTextIfExists(UNIDAD_SEL,      OPT_UNIDAD_TODAS);
    selectByTextIfExists(MES_SEL,         OPT_MES_TODOS);
    selectByTextIfExists(SOLICITANTE_SEL, OPT_SOLIC_TODOS);
    selectByTextIfExists(ATENDIO_SEL,     OPT_ATENDIO_TODOS);
    selectByTextIfExists(PROCESO_SEL,     OPT_PROCESO_TODOS);
    selectByTextIfExists(ESTATUS_SEL,     OPT_ESTATUS_TODOS);

    cy.get(ANIO_INPUT).clear({ force: true });
  };

  /** Selecciona una unidad específica (Kiosko / Coca / Todas las unidades) */
  const setUnidad = (text: 'Kiosko' | 'Coca' | 'Todas las unidades') => {
    selectByTextIfExists(UNIDAD_SEL, text);
  };

  /** Selecciona el primer mes real distinto de "Todos los meses" */
  const setPrimerMesValido = () => {
    cy.get(MES_SEL).then($sel => {
      const el = $sel[0] as HTMLSelectElement;
      const opt = Array.from(el.options).find(o => o.value && o.text.trim() !== OPT_MES_TODOS);
      if (opt) {
        cy.wrap(el).select(opt.value, { force: true });
      }
    });
  };

  /** Hace clic en Buscar y espera un poco */
  const buscar = () => {
    cy.get(BTN_BUSCAR)
      .scrollIntoView()
      .should('be.visible')
      .click({ force: true });

    cy.wait(800);
  };

  /** Valida que haya tabla y al menos 0+ filas (no truena si no hay registros) 
  const validarTablaExiste = () => {
    cy.get(TABLA_CONTAINER).should('exist');
    cy.get(TABLA_CONTAINER).find('table').should('exist');
  };*/

  // ========= Setup =========

  before(() => {
    cy.session('login-kiosko', () => {
      cy.visit('/Login');
      cy.get<HTMLInputElement>('#correo').type('arte@tester.com', { log: false });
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
        cy.get<HTMLInputElement>('#correo').type('arte@tester.com', { log: false });
        cy.get<HTMLInputElement>('#password').type('12345678', { log: false });
        cy.get('#botonLogin').click();
        cy.visit(PAGE_URL);
      }
    });

    cy.url().should('include', PAGE_URL);

    cy.intercept('GET', EP_SEARCH).as('buscarDocs');
    cy.intercept('GET', EP_EXPORT).as('exportarDocs');

    //cy.get(BTN_BUSCAR, { timeout: 20000 }).should('be.visible');
  });

  // ========= ESCENARIOS =========

  it('Consulta general con todos los filtros en estado "Todos..."', () => {
    limpiarFiltros();
    buscar();

    cy.wait('@buscarDocs').its('response.statusCode').should('eq', 200);

    //validarTablaExiste();
    cy.wait(1500);
  });

  it('Filtra por unidad de negocio y estatus', () => {
    limpiarFiltros();

    setUnidad('Kiosko');
    selectByTextIfExists(ESTATUS_SEL, 'Autorizado');

    buscar();
    cy.wait('@buscarDocs').its('response.statusCode').should('eq', 200);

    //validarTablaExiste();
    cy.wait(1500);
  });

  it('Filtra por año y mes', () => {
    limpiarFiltros();

    cy.get(ANIO_INPUT)
      .clear({ force: true })
      .type('2025', { force: true });

    setPrimerMesValido();

    buscar();
    cy.wait('@buscarDocs').its('response.statusCode').should('eq', 200);

    // validarTablaExiste();
    cy.wait(1500);
  });

  it('Filtra por nombre del solicitante y quién atendió', () => {
    limpiarFiltros();

    cy.get(ANIO_INPUT)
      .clear({ force: true })
      .type('2025', { force: true });

    // Escenario
    selectByTextIfExists(SOLICITANTE_SEL, 'Fabian');
    selectByTextIfExists(ATENDIO_SEL, 'Arte');

    setUnidad('Coca');

    buscar();
    cy.wait('@buscarDocs').its('response.statusCode').should('eq', 200);

    // validarTablaExiste();
    cy.wait(1500);
  });

  it('Filtra por proceso vinculado y estatus "En revisión"', () => {
    limpiarFiltros();

    cy.get(ANIO_INPUT)
      .clear({ force: true })
      .type('2025', { force: true });

    setUnidad('Kiosko');

    selectByTextIfExists(PROCESO_SEL, 'Proceso QA 720378');
    selectByTextIfExists(ESTATUS_SEL, 'En revisión');

    buscar();
    cy.wait('@buscarDocs').its('response.statusCode').should('eq', 200);

    // validarTablaExiste();
    cy.wait(1500);
  });

  it('Exporta a Excel después de una búsqueda con filtros básicos', () => {
    limpiarFiltros();

    setUnidad('Kiosko');
    cy.get(ANIO_INPUT)
      .clear({ force: true })
      .type('2025', { force: true });

    buscar();
    cy.wait('@buscarDocs').its('response.statusCode').should('eq', 200);

    cy.get(BTN_EXPORTAR)
      .scrollIntoView()
      .should('be.visible')
      .click({ force: true });

   /* cy.wait('@exportarDocs')
      .its('response.statusCode')
      .should('be.oneOf', [200, 201, 204]);*/

    cy.wait(2000);
  });
});
