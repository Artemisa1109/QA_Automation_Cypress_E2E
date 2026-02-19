/// <reference types="cypress" />
Cypress.on('uncaught:exception', () => false);

describe('Bandeja de autorizaciones — SOLO FILTROS', () => {
  // ========= Rutas / Endpoints =========
  const PAGE_URL = '/AutorizacionImpresionDocumentos' as const;

  const EP_VISTA_PARCIAL =
    '**/AutorizacionImpresionDocumentos/ObtenerVistaParcial*' as const;

  const EP_TABLA =
    '**/AutorizacionImpresionDocumentos/AutorizacionImpresionDocumentosTabla*' as const;

  // ========= Filtros =========
  const TIPO_SOL = '#tipoSolicitud' as const; // <select>
  const FECHA = '#fechaSeleccionada' as const; // input date/text

  // nombreSolicitante es Select2 (container)
  const NOMBRE_SOL_S2 = '#select2-nombreSolicitante-container' as const;

  const BTN_BUSCAR = '#btnBuscar' as const;

  // ========= Tabla / Paginación =========
  const TABLA = '#tablaSolicitudesDocumentos' as const;
  const PAGINACION = '#paginacionContainer' as const;

  const RUN = Date.now().toString().slice(-6);

  // ========= Helpers =========

  const ensureLoggedIn = () => {
    cy.session('login-kiosko', () => {
      cy.visit('/Login');
      cy.get<HTMLInputElement>('#correo').type('arte@tester.com', { log: false });
      cy.get<HTMLInputElement>('#password').type('12345678', { log: false });
      cy.get('#botonLogin').click();
      cy.url().should('include', '/Dashboard');
    });
  };

  /** Select normal: por texto exacto */
  const selectByText = (selector: string, text: string) => {
    cy.get<HTMLSelectElement>(selector).should('exist').select(text, { force: true });
  };

  /** Select normal: primera opción válida (no vacío) */
  const selectFirstNonEmpty = (selector: string) => {
    cy.get<HTMLSelectElement>(selector).then($sel => {
      const el = $sel[0];
      const opts = Array.from(el.options);
      const firstValid = opts.find(o => o.value && o.value.trim() !== '');
      if (!firstValid) throw new Error(`No hay opción válida en ${selector}`);
      cy.wrap(el).select(firstValid.value, { force: true });
    });
  };

  /** Select2: elegir opción por texto */
  const select2Pick = (containerSelector: string, optionText: string) => {
    cy.get(containerSelector).scrollIntoView().click({ force: true });

    // el dropdown de select2 vive fuera del modal normalmente
    cy.get('.select2-results__options', { timeout: 10000 }).should('be.visible');

    cy.contains('.select2-results__option', new RegExp(`^${optionText}$`, 'i'))
      .scrollIntoView()
      .click({ force: true });

    cy.get(containerSelector).should('contain', optionText);
  };

  const setFecha = (value: string) => {
    cy.get<HTMLInputElement>(FECHA).clear({ force: true }).type(value, { force: true });
    cy.get(FECHA).blur();
  };

  const buscar = () => {
    cy.get(BTN_BUSCAR).scrollIntoView().should('be.visible').click({ force: true });
    cy.wait('@tabla');
    cy.get(TABLA, { timeout: 20000 }).should('be.visible');
  };

  const assertTablaLoaded = () => {
    cy.get(TABLA).should('be.visible');
    cy.get(TABLA).find('thead').should('exist');
    cy.get(TABLA).find('tbody').should('exist');
  };

  // ========= Setup limpio (sin loops) =========

  before(() => {
    ensureLoggedIn();
  });

  beforeEach(() => {
    // Intercepts ANTES de visitar para no perder la primera request
    cy.intercept('GET', EP_VISTA_PARCIAL).as('vista');
    cy.intercept('GET', EP_TABLA).as('tabla');

    cy.visit(PAGE_URL);

    // No validamos URL (frágil con redirects). Validamos UI base.
    cy.wait('@vista', { timeout: 20000 });

    cy.get(BTN_BUSCAR, { timeout: 20000 }).should('be.visible');
    cy.get(TABLA, { timeout: 20000 }).should('exist');
  });

  // =========================================================
  // ===================== SOLO FILTROS ======================
  // =========================================================

  it('Búsqueda sin filtros (default) carga tabla', () => {
    buscar();
    assertTablaLoaded();

    cy.get(PAGINACION).should('exist');
    cy.wait(1500);
  });

  it('Filtra por Tipo de solicitud (Alta) y carga tabla', () => {
    selectByText(TIPO_SOL, 'Alta');

    buscar();
    assertTablaLoaded();

    cy.wait(1500);
  });

  it('Filtra por Tipo de solicitud (Cancelación) y carga tabla', () => {
    selectByText(TIPO_SOL, 'Cancelación');

    buscar();
    assertTablaLoaded();

    cy.wait(1500);
  });

  it('Filtra por Tipo de solicitud (Edición) y carga tabla', () => {
    selectByText(TIPO_SOL, 'Edición');

    buscar();
    assertTablaLoaded();

    cy.wait(1500);
  });

  it('Filtra por Tipo de solicitud (Impresión) y carga tabla', () => {
    selectByText(TIPO_SOL, 'Impresión');

    buscar();
    assertTablaLoaded();

    cy.wait(1500);
  });

  it('Filtra por Nombre del solicitante (Select2) y carga tabla', () => {
    // aquí NO sé tus opciones exactas; por ahora tomamos “Todos los Empleados” como reset,
    // y luego intentamos una opción diferente si existe.
    // Si me pasas 2-3 nombres reales del select2, lo dejo exacto.

    // Intento elegir una opción distinta a "Todos los Empleados"
    // Si falla por datos, cámbialo por un nombre real.
    select2Pick(NOMBRE_SOL_S2, 'Maria');

    buscar();
    assertTablaLoaded();

    cy.wait(1500);
  });

  it('Filtro por fecha específica (si no hay resultados, no debe romper la UI)', () => {
    // Ajusta el formato al que acepte tu input (ej: DD/MM/YYYY)
    setFecha('19/10/2022');

    buscar();
    assertTablaLoaded();

    // Puede haber 0 filas; no hacemos assert duro
    cy.get(TABLA).find('tbody tr').then($rows => {
      cy.log(`Filas encontradas: ${$rows.length} (RUN ${RUN})`);
    });

    cy.wait(1500);
  });

  it('Paginación: ir a página 2 (si existe) recarga tabla', () => {
    buscar();

    cy.get(PAGINACION).within(() => {
      cy.contains('a.page-link', /^2$/).then($a => {
        if ($a.length) {
          cy.wrap($a).click({ force: true });
          cy.wait('@tabla');
        }
      });
    });

    assertTablaLoaded();
    cy.wait(1500);
  });
});
