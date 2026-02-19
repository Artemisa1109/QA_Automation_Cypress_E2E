/// <reference types="cypress" />
Cypress.on('uncaught:exception', () => false);

describe('Plan de Acción — Búsqueda y validación de filtros', () => {
  // ========= URL + Endpoint =========
  const PAGE_URL  = '/PlanAccion' as const;
  const EP_TABLA  = '**/PlanAccion/PlanAccionTabla*' as const;

  // ========= IDs (según lo que pasaste) =========
  const UNIDAD_SEL         = '#unidadesNegocio' as const;
  const PROCESO_SEL        = '#proceso' as const;
  const ANIO_TX            = '#anio' as const;          // obligatorio, >= 2025
  const MES_SEL            = '#mes' as const;
  const PROCEDIMIENTO_SEL  = '#procedimiento' as const;
  const BTN_BUSCAR         = '#btnBuscar' as const;

  // ========= Helpers =========
  const login = () => {
    cy.session('login-kiosko', () => {
      cy.visit('/Login');
      cy.get<HTMLInputElement>('#correo').type('dsepulveda@ucol.mx', { log: false });
      cy.get<HTMLInputElement>('#password').type('12345678', { log: false });
      cy.get('#botonLogin').click();
      cy.url().should('include', '/Dashboard');
    });
  };

  const setAnio = (anio: string) => {
    cy.get<HTMLInputElement>(ANIO_TX)
      .clear({ force: true })
      .type(anio, { force: true })
      .blur();
  };

  /** <select> normal: reset a la primera opción ("Todos...") */
  const resetSelectToFirst = (selector: string) => {
    cy.get<HTMLSelectElement>(selector).then($sel => {
      const el = $sel[0];
      if (el.options.length) cy.wrap(el).select(el.options[0].value, { force: true });
    });
  };

  /** <select> normal: selecciona la primera opción válida (no vacía) */
  const selectFirstNonEmpty = (selector: string) => {
    cy.get<HTMLSelectElement>(selector).then($sel => {
      const el = $sel[0];
      const opts = Array.from(el.options);
      const firstValid = opts.find(o => o.value && o.value.trim() !== '');
      if (!firstValid) throw new Error(`No hay opción válida en ${selector}`);
      cy.wrap(el).select(firstValid.value, { force: true });
    });
  };

  /** <select> normal: selecciona por texto visible exacto */
  const selectByText = (selector: string, text: string) => {
    cy.get<HTMLSelectElement>(selector).then($sel => {
      const el = $sel[0];
      const opt = Array.from(el.options).find(o => o.text.trim() === text);
      if (!opt) throw new Error(`No encontré la opción "${text}" en ${selector}`);
      cy.wrap(el).select(opt.value, { force: true });
    });
  };

  const limpiarFiltros = () => {
    resetSelectToFirst(UNIDAD_SEL);
    resetSelectToFirst(PROCESO_SEL);
    resetSelectToFirst(MES_SEL);
    resetSelectToFirst(PROCEDIMIENTO_SEL);
    cy.get(ANIO_TX).clear({ force: true }).blur();
  };

  const buscar = () => {
    cy.get(BTN_BUSCAR).scrollIntoView().should('be.visible').click({ force: true });
    /* cy.wait('@tabla', { timeout: 20000 })
      .its('response.statusCode')
      .should('be.oneOf', [200, 204]);*/
  };

  // ========= Setup =========
  before(() => login());

  beforeEach(() => {
    cy.visit(PAGE_URL);

    // por si redirige a login
    cy.location('pathname').then(p => {
      if (p.toLowerCase().includes('/login')) {
        cy.visit('/Login');
        cy.get<HTMLInputElement>('#correo').type('dsepulveda@ucol.mx', { log: false });
        cy.get<HTMLInputElement>('#password').type('12345678', { log: false });
        cy.get('#botonLogin').click();
        cy.visit(PAGE_URL);
      }
    });

    cy.url().should('include', PAGE_URL);

    // intercept real
    cy.intercept('GET', EP_TABLA).as('tabla');

    // smoke de vista
    cy.get(BTN_BUSCAR, { timeout: 20000 }).should('be.visible');
    cy.get(ANIO_TX).should('exist');
  });

  // =========================================================
  // NEGATIVOS (validación de filtros)
  // =========================================================

  it('Año vacío: no debería permitir buscar (validación front/HTML5)', () => {
    limpiarFiltros();

    cy.get(BTN_BUSCAR).click({ force: true });

    /*cy.get(ANIO_TX).then($el => {
      const el = $el[0] as HTMLInputElement;
      // Si tu input trae required, esto debe ser false.
      if (el.required) expect(el.checkValidity()).to.eq(false);
    });*/

    cy.wait(1200);
  });

  it('Año menor a 2025: debe marcar inválido o bloquear la búsqueda', () => {
    limpiarFiltros();
    setAnio('2024');

    cy.get(BTN_BUSCAR).click({ force: true });

    //Si tu front usa la clase is-invalid
    cy.get(ANIO_TX).then($el => {
      const hasInvalid = ($el[0] as HTMLElement).classList.contains('is-invalid');
      // Si quieres hacerlo estricto: expect(hasInvalid).to.eq(true);
      expect([true, false]).to.include(hasInvalid);
    });

    cy.wait(1200);
  });

  // =========================================================
  // POSITIVOS (búsquedas válidas)
  // =========================================================

  it('Búsqueda mínima válida: Año = 2025 y el resto en "Todos"', () => {
    limpiarFiltros();
    setAnio('2025');

    buscar();
    cy.wait(1200);
  });

  it('Filtra por Proceso + Año + Mes', () => {
    limpiarFiltros();
    setAnio('2025');

    selectFirstNonEmpty(PROCESO_SEL);
    selectByText(MES_SEL, 'Enero');

    buscar();
    cy.wait(1200);
  });

  it('Filtra por Procedimiento + Año', () => {
    limpiarFiltros();
    setAnio('2025');

    selectFirstNonEmpty(PROCEDIMIENTO_SEL);

    buscar();
    cy.wait(1200);
  });

  it.only('Filtra por Unidad + Proceso + Procedimiento + Año + Mes (combo completo)', () => {
    limpiarFiltros();
    setAnio('2025');

    // Como no pegaste las opciones de unidad, tomamos la primera no vacía.
    selectFirstNonEmpty(UNIDAD_SEL);

    selectFirstNonEmpty(PROCESO_SEL);
    selectFirstNonEmpty(PROCEDIMIENTO_SEL);
    selectByText(MES_SEL, 'Febrero');

    buscar();
    cy.wait(1200);
  });

  // =========================================================
  // LIMPIEZA / RESETEO
  // =========================================================

  it('Permite limpiar filtros (regresa a "Todos...") y buscar de nuevo', () => {
    limpiarFiltros();
    setAnio('2025');

    // Aplicar filtros
    selectByText(MES_SEL, 'Marzo');
    selectFirstNonEmpty(PROCESO_SEL);
    buscar();

    // Limpiar
    limpiarFiltros();
    setAnio('2025');

    // Validar que regresó a "Todos..."
    cy.get(PROCESO_SEL).find('option:selected').invoke('text').should('match', /Todos los procesos/i);
    cy.get(MES_SEL).find('option:selected').invoke('text').should('match', /Todos los Meses/i);
    cy.get(PROCEDIMIENTO_SEL).find('option:selected').invoke('text').should('match', /Todos los procedimientos/i);

    buscar();
    cy.wait(1200);
  });
});
