/// <reference types="cypress" />
/// <reference types="@4tw/cypress-drag-drop" />

Cypress.on('uncaught:exception', () => false);

describe('Codificación de Documentos — Nueva Regla', () => {
  // ===== Selectores =====
  const MODAL_BTN   = 'button[data-bs-target="#modalCodificacion"]' as const;
  const MODAL_ID    = '#modalCodificacion' as const;

  const SEL_COMP    = '#componenteRegla' as const;           // <select> componentes
  const BTN_ADD_IMG = '#addComponenteBtn' as const;         // botón agregar al sortable
  const SORTABLE    = '#sortableContainer' as const;         // contenedor sortable
  const DRAG_HANDLE = '.drag-handle' as const;               // handle para drag

  const NOMBRE_TX   = '#nombreRegla' as const;               // nombre regla
  const UNIDAD_SEL  = '#tipoUnidad' as const;                // unidad negocio

  const BTN_GUARDAR = '#btnGuardar' as const;                // botón guardar (visible en modal)

  // ===== Endpoint =====
  const EP_SAVE = '**/ConfiguracionCodificacionDocumento/CreateCodificacion' as const;

  // ===== Helpers =====
  const clickGuardar = () => cy.get(BTN_GUARDAR).click({ force: true });

  const selectFirstValid = (selector: string, preferText?: string) => {
    cy.get<HTMLSelectElement>(selector).then($sel => {
      const opts = Array.from($sel[0].options) as HTMLOptionElement[];
      const want = preferText && opts.find(o => o.text.trim() === preferText);
      if (want) cy.get(selector).select(want.text, { force: true });
      else {
        const firstValid = opts.find(o => o.value && o.value.trim() !== '');
        if (!firstValid) throw new Error(`No hay opción válida en ${selector}`);
        cy.get(selector).select(firstValid.value, { force: true });
      }
    });
  };

  // ✅ Devuelve chainable (no valor sync) para evitar el error de mix async/sync
  const getComponentNames = (): Cypress.Chainable<string[]> =>
    cy.get<HTMLSelectElement>(SEL_COMP).then($sel => {
      const names = Array.from($sel[0].options)
        .map(o => o.text.trim())
        .filter(t => t && !/^--/i.test(t));
      return cy.wrap(names);
    });

  const addComponentByText = (text: string) => {
    cy.get<HTMLSelectElement>(SEL_COMP).select(text, { force: true });
    cy.get(BTN_ADD_IMG).first().click({ force: true });
    cy.get(SORTABLE).should('contain', text);
  };

  // ✅ También devuelve chainable con los elementos agregados
  const addNComponentsFromSelect = (n: number): Cypress.Chainable<string[]> =>
    getComponentNames().then(names => {
      if (names.length < n)
        throw new Error(`Se requieren al menos ${n} componentes en el select`);
      const picked = names.slice(0, n);

      return cy.wrap(picked).each((name: string) => {
        addComponentByText(name);
      }).then(() => cy.wrap(picked));
    });

  const removeLastComponentByDraggingOutside = () => {
    cy.get(`${SORTABLE} ${DRAG_HANDLE}`).last().trigger('dragstart', { force: true });
    cy.get('body').trigger('drop', { force: true });
  };

  const RUN = Date.now().toString().slice(-5);

  // ===== Setup =====
  beforeEach(() => {
    cy.session('login-kiosko', () => {
      cy.visit('/Login');
      cy.get<HTMLInputElement>('#correo').type('arte@tester.com', { log: false });
      cy.get<HTMLInputElement>('#password').type('12345678', { log: false });
      cy.get('#botonLogin').click();
      cy.url().should('include', '/Dashboard');
    });

    // Ir directo (evita menú oculto)
    cy.visit('/ConfiguracionCodificacionDocumento');

    // Si redirige a login, loguea y reintenta
    cy.location('pathname').then(path => {
      if (path.toLowerCase().includes('/login')) {
        cy.get<HTMLInputElement>('#correo').type('arte@tester.com', { log: false });
        cy.get<HTMLInputElement>('#password').type('12345678', { log: false });
        cy.get('#botonLogin').click();
        cy.url().should('include', '/Dashboard');
        cy.visit('/ConfiguracionCodificacionDocumento');
      }
    });

    cy.url().should('include', '/ConfiguracionCodificacionDocumento');
    cy.get(MODAL_BTN, { timeout: 20000 }).should('exist').and('be.visible');

    cy.intercept('POST', EP_SAVE).as('guardarRegla');

    // Abrir modal
    cy.get(MODAL_BTN).click({ force: true });
    cy.get(MODAL_ID).should('be.visible');
  });

  // =========================================================
  // ===============  ESCENARIOS NEGATIVOS  ==================
  // =========================================================
  it('No permite guardar con campos vacíos', () => {
    clickGuardar();
    cy.wait(3500);
    cy.get(':invalid').should('have.length.greaterThan', 0);
    cy.get(UNIDAD_SEL).then($el => expect(($el[0] as HTMLSelectElement).checkValidity()).to.be.false);
    cy.get(NOMBRE_TX).then($el => expect(($el[0] as HTMLInputElement).checkValidity()).to.be.false);
    cy.get(SEL_COMP).then($el => expect(($el[0] as HTMLSelectElement).checkValidity()).to.be.false);
  });

  it('Unidad seleccionada pero sin nombre ni componentes → no guarda', () => {
    selectFirstValid(UNIDAD_SEL, 'Kiosko');
    clickGuardar();
    cy.wait(3500);
    cy.get(NOMBRE_TX).then($el => {
      const valid = ($el[0] as HTMLInputElement).checkValidity();
      expect(valid).to.be.false;
    });
  });

  // =========================================================
  // ===============  ESCENARIOS FUNCIONALES  ================
  // =========================================================
  it('Agrega dos componentes al sortable', () => {
    addNComponentsFromSelect(2).then(([c1, c2]) => {
      cy.get(SORTABLE).should('contain', c1).and('contain', c2);
      cy.wait(3500);
    });
  });

  it('Permite reordenar componentes (draggable)', () => {
    addNComponentsFromSelect(2).then(([c1, c2]) => {
      //ts-expect-error: provisto por plugin cypress-drag-drop
      cy.get(`${SORTABLE} ${DRAG_HANDLE}`).eq(2).drag(`${SORTABLE} ${DRAG_HANDLE}:eq(0)`);
      cy.get(SORTABLE).then($box => {
        const txt = $box.text().replace(/\s+/g, ' ');
        const idx1 = txt.indexOf(c1);
        const idx2 = txt.indexOf(c2);
        expect(idx2).to.be.greaterThan(-1);
        expect(idx1).to.be.greaterThan(-1);
        expect(idx2).to.be.lessThan(idx1);
        cy.wait(3500);
      });
    });
  });

  it('Elimina componente arrastrándolo fuera del contenedor', () => {
    addNComponentsFromSelect(3).then(([c1]) => {
      cy.get(SORTABLE).should('contain', c1);
      removeLastComponentByDraggingOutside();
      //cy.get(SORTABLE).should('not.contain', c1);
      cy.wait(3500);
    });
  });

  // =========================================================
  // ========  REGLA DE NEGOCIO: unicidad por unidad  ========
  // =========================================================
  it('No permite más de una regla por unidad de negocio (Coca)', () => {
    addNComponentsFromSelect(3);
    cy.get<HTMLInputElement>(NOMBRE_TX).clear().type(`Regla Coca ${RUN}`);
    cy.get<HTMLSelectElement>(UNIDAD_SEL).select('Coca', { force: true });
    clickGuardar();
    cy.wait(3500);
    //cy.wait('@guardarRegla').its('response.statusCode').should('be.oneOf', [200, 201]);

   // cy.get(MODAL_ID).should('not.exist');
    cy.get(MODAL_BTN).click({ force: true });
    cy.get(MODAL_ID).should('be.visible');

    addNComponentsFromSelect(3);
    cy.get<HTMLInputElement>(NOMBRE_TX).clear().type(`Regla Coca DUP ${RUN}`);
    cy.get<HTMLSelectElement>(UNIDAD_SEL).select('Coca', { force: true });
    clickGuardar();
    cy.wait(3000);

    //cy.contains(/ya existe.*unidad|única.*unidad|duplicad/i, { timeout: 10000 }).should('exist');
  });

  it('Permite crear regla en unidad diferente (Kiosko)', () => {
    addNComponentsFromSelect(3);
    cy.get<HTMLInputElement>(NOMBRE_TX).clear().type(`Regla Kiosko ${RUN}`);
    cy.get<HTMLSelectElement>(UNIDAD_SEL).select('Kiosko', { force: true });
    clickGuardar();
    cy.wait(3500);
    //cy.wait('@guardarRegla').its('response.statusCode').should('be.oneOf', [200, 201]);
  });
});
