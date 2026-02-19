/// <reference types="cypress" />
Cypress.on('uncaught:exception', () => false);

describe('Configuración de Mapa de Macroproceso — Flujo principal', () => {
  // ========= Rutas & Endpoints =========
  const PAGE_URL  = '/ConfMapaMacroProceso' as const;
  const EP_CREATE = '**/ConfMapaMacroProceso/CreateConfigMapaMacro' as const;

  // ========= Selectores vista principal =========
  const UNIDAD_S2          = '#select2-unidadesNegocio-container' as const;
  const ANIO_INPUT         = '#año' as const;
  const NOMBRE_MAPA_S2     = '#select2-nombreMapaMacroProceso-container' as const;

  const BTN_NUEVO_MAPA     = 'button[data-bs-target="#modalConfMapaMacroProceso"]' as const;
  const MODAL_ID           = '#modalConfMapaMacroProceso' as const;

  // ========= Dentro del modal =========
  // AJUSTA este ID al real del input de nombre dentro del modal:
  const NOMBRE_MODAL_TX    = '#nombreMapaMacroProceso' as const;

  // Pestañas (tabs) por atributo for
  const TAB_TIPO_MACRO     = 'label.tab[for="radio-2"]' as const; // "Tipo de macro"
  const TAB_PROCESO        = 'label.tab[for="radio-3"]' as const; // "Proceso"

  // Select2 dentro del modal
  const TIPO_MACRO_TAB2_S2 = '#select2-tipoMacroTab2-container' as const;
  const TIPO_MACRO_PROC_S2 = '#select2-tipoMacroSelectProceso-container' as const;
  const PROCESO_S2         = '#select2-procesoSelect-container' as const;

  // Color
  const COLOR_DROPDOWN_BTN = '#colorDropdownButton' as const;

  // Botones dentro del modal
  const BTN_AGREGAR_TIPO   = '#btnAgregarTipoMacro' as const;
  const BTN_AGREGAR_PROC   = '#btnAgregarProceso' as const;
  const BTN_GUARDAR        = '#btnGuardar' as const;

  // ========= Parámetros =========
  const RUN  = Date.now().toString().slice(-6);
  const YEAR = 2025;

  // ========= Helpers =========

  /** Select2 estable: rompe cadena después de click y reubica elemento. */
  const seleccionarSelect2 = (containerSelector: string, optionRegex?: RegExp) => {
    cy.get(containerSelector)
      .should('exist')
      .scrollIntoView();

    cy.get(containerSelector).click({ force: true });

    cy.get('.select2-results__options', { timeout: 10000 })
      .should('be.visible');

    if (optionRegex) {
      cy.contains('.select2-results__option', optionRegex)
        .scrollIntoView()
        .click({ force: true });
    } else {
      cy.get('.select2-results__option')
        .not('.select2-results__option--disabled')
        .first()
        .scrollIntoView()
        .click({ force: true });
    }

    if (optionRegex) {
      cy.get(containerSelector).should($el => {
        const text = $el.text().trim();
        expect(optionRegex.test(text)).to.be.true;
      });
    }
  };

  /** Abrir modal usando Bootstrap; si no, fallback al botón. */
  const openModal = () => {
    cy.window().then(win => {
      const el = win.document.querySelector(MODAL_ID) as any;
      const BS = (win as any).bootstrap?.Modal;

      if (BS && el) {
        BS.getOrCreateInstance(el).show();
      } else {
        cy.get(BTN_NUEVO_MAPA)
          .scrollIntoView()
          .should('be.visible')
          .click({ force: true });
      }
    });

    cy.get(MODAL_ID, { timeout: 10000 }).should('be.visible');
  };

  const setAnioValido = () => {
    cy.get<HTMLInputElement>(ANIO_INPUT)
      .scrollIntoView()
      .should('be.visible')
      .clear({ force: true })
      .type(String(YEAR), { delay: 0, force: true });
  };

  /** Ir a pestaña "Tipo de macro" (radio-2) */
  const irATabTipoMacro = () => {
    cy.get(TAB_TIPO_MACRO)
      .scrollIntoView()
      .should('be.visible')
      .click({ force: true });
  };

  /** Ir a pestaña "Proceso" (radio-3) */
  const irATabProceso = () => {
    cy.get(TAB_PROCESO)
      .scrollIntoView()
      .should('be.visible')
      .click({ force: true });
  };

  /** Escribir nombre del mapa dentro del modal */
  const setNombreEnModal = () => {
    const nombre = `MAPA MACRO QA ${RUN}`;
    cy.get(NOMBRE_MODAL_TX)
      .should('be.visible')
      .click({ force: true })
      .clear({ force: true })
      .type(nombre, { delay: 0, force: true });
  };

  const clickGuardar = () =>
    cy.get(BTN_GUARDAR)
      .scrollIntoView()
      .should('be.visible')
      .click({ force: true });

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
    cy.intercept('POST', EP_CREATE).as('guardarMapa');

    cy.visit(PAGE_URL);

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
  });

  // ========= ESCENARIO POSITIVO COMPLETO =========

  it('Configura y guarda un mapa de macroproceso válido', () => {
    // 1) Unidad de negocio (Kiosko o Coca)
    seleccionarSelect2(UNIDAD_S2, /Kiosko|Coca/i);

    // 2) Año (>= 2025)
    setAnioValido();

    // 3) Nombre del mapa de macroproceso (select principal)
    seleccionarSelect2(NOMBRE_MAPA_S2); // primera opción válida

    // 4) Abrir modal "Nuevo mapa de macroproceso"
    openModal();

    // 5) Escribir nombre del mapa dentro del modal
    setNombreEnModal();

    // 6) Ir a pestaña "Tipo de macro"
    irATabTipoMacro();

    // 7) Seleccionar un tipo de macro en la pestaña 2
    seleccionarSelect2(TIPO_MACRO_TAB2_S2);

    // 8) Agregar tipo de macro
    cy.get(BTN_AGREGAR_TIPO)
      .scrollIntoView()
      .should('be.visible')
      .click({ force: true });

    // 9) Ir a pestaña "Proceso"
    irATabProceso();

    // 10) Seleccionar tipo de macro en sección Proceso
    seleccionarSelect2(TIPO_MACRO_PROC_S2);

    // 11) Seleccionar proceso
    seleccionarSelect2(PROCESO_S2);

    // 12) Elegir color
    cy.get(COLOR_DROPDOWN_BTN)
      .scrollIntoView()
      .should('be.visible')
      .click({ force: true });

    cy.get('.dropdown-menu.show .dropdown-item')
      .first()
      .click({ force: true });

    // 13) Agregar proceso
    cy.get(BTN_AGREGAR_PROC)
      .scrollIntoView()
      .should('be.visible')
      .click({ force: true });

    // 14) Guardar
    clickGuardar();

    // 15) (opcional) validar backend
    // cy.wait('@guardarMapa')
    //   .its('response.statusCode')
    //   .should('be.oneOf', [200, 201]);
  });
});
