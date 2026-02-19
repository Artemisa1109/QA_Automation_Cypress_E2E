/// <reference types="cypress" />
Cypress.on('uncaught:exception', () => false);

describe('Codificación de Documentos — Nueva Regla', () => {
  // ===== Selectores =====
  const MENU_LINK   = 'a[href="/ConfiguracionCodificacionDocumento"]' as const; // enlace del menú
  const MODAL_BTN   = 'button[data-bs-target="#modalCodificacion"]' as const;
  const MODAL_ID    = '#modalCodificacion' as const;

  const SEL_COMP    = '#componenteRegla' as const;           // <select> de componentes
  const BTN_ADD_IMG = 'img[alt="Agregar"]' as const;         // botón para agregar al sortable
  const SORTABLE    = '#sortableContainer' as const;         // contenedor sortable
  const DRAG_HANDLE = '.drag-handle' as const;               // handle para arrastrar

  const NOMBRE_TX   = '#nombreRegla' as const;               // nombre de la regla
  const UNIDAD_SEL  = '#tipoUnidad' as const;                // unidad de negocio

  // Botón guardar (buscado por texto para evitar acoplar a IDs)
  const BTN_GUARDAR_Q = 'button, [type="submit"], a' as const;

  // ===== Endpoint =====
  const EP_SAVE = '**/ConfiguracionCodificacionDocumento/CreateCodificacion' as const;

  // ===== Helpers =====
  const goToConfiguracion = () => {
    // 1) Navega a Home/Dashboard (o directamente a la app raíz)
    cy.visit('/');

    // 2) Click al enlace del menú hacia Configuracion de codificacion de documentos
    cy.get(MENU_LINK).should('be.visible').click({ force: true });

    // 3) Verifica que estamos en la vista correcta (texto sin tildes, en minúsculas)
    cy.contains(/configuracion de codificacion de documentos/i, { timeout: 20000 })
      .should('be.visible');

    // Alternativa si prefieres ir directo por URL:
    // cy.visit('/ConfiguracionCodificacionDocumento');
    // cy.contains(/configuracion de codificacion de documentos/i, { timeout: 20000 }).should('be.visible');
  };

  const openModal = () => {
    cy.get(MODAL_BTN).click({ force: true });
    cy.get(MODAL_ID).should('be.visible');
  };

  const clickGuardar = () =>
    cy.contains<HTMLButtonElement>(BTN_GUARDAR_Q, /^guardar$/i).click({ force: true });

  const selectFirstValid = (selector: string, preferText?: string) => {
    cy.get<HTMLSelectElement>(selector).then($sel => {
      const opts = Array.from($sel[0].options) as HTMLOptionElement[];
      const want = preferText && opts.find(o => o.text.trim() === preferText);
      if (want) {
        cy.get(selector).select(want.text, { force: true });
      } else {
        const firstValid = opts.find(o => o.value && o.value.trim() !== '');
        if (!firstValid) throw new Error(`No hay opción válida en ${selector}`);
        cy.get(selector).select(firstValid.value, { force: true });
      }
    });
  };

  const getComponentNames = (): Cypress.Chainable<string[]> =>
    cy.get<HTMLSelectElement>(SEL_COMP).then($sel => {
      const names = Array.from($sel[0].options)
        .map(o => o.text.trim())
        .filter(t => t && !/^--/i.test(t));
      return names;
    });

  const addComponentByText = (text: string) => {
    cy.get<HTMLSelectElement>(SEL_COMP).select(text, { force: true });
    cy.get(BTN_ADD_IMG).first().click({ force: true });
    cy.get(SORTABLE).should('contain', text);
  };

  const addNComponentsFromSelect = (n: number) =>
    getComponentNames().then(names => {
      if (names.length < n) throw new Error(`Se requieren al menos ${n} componentes en el select`);
      for (let i = 0; i < n; i++) addComponentByText(names[i]);
      return names.slice(0, n);
    });

  const removeLastComponentByDraggingOutside = () => {
    cy.get(`${SORTABLE} ${DRAG_HANDLE}`).last()
      .trigger('dragstart', { force: true });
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

    goToConfiguracion();                       // <<< aquí navegamos a "Configuracion de codificacion de documentos"
    cy.intercept('POST', EP_SAVE).as('guardarRegla');
    openModal();
  });

  // =========================================================
  // ===============  ESCENARIOS NEGATIVOS  ==================
  // =========================================================

  it('No permite guardar con campos vacíos', () => {
    clickGuardar();
    cy.wait(400); // pequeño respiro para la UI

    // Valida required por HTML5
    cy.get(':invalid').should('have.length.greaterThan', 0);

    // Específicos (si son required en HTML)
    cy.get(UNIDAD_SEL).then($el => expect(($el[0] as HTMLSelectElement).checkValidity()).to.be.false);
    cy.get(NOMBRE_TX).then($el => expect(($el[0] as HTMLInputElement).checkValidity()).to.be.false);
    cy.get(SEL_COMP).then($el => expect(($el[0] as HTMLSelectElement).checkValidity()).to.be.false);
  });

  it('Unidad seleccionada pero sin nombre ni componentes → no guarda', () => {
    selectFirstValid(UNIDAD_SEL, 'Kiosko');
    clickGuardar();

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
    });
  });

  it('Permite reordenar componentes (draggable)', () => {
    addNComponentsFromSelect(2).then(([c1, c2]) => {
      // mover el segundo al primer lugar (requiere cypress-drag-drop)
      // @ts-expect-error: método agregado por el plugin cypress-drag-drop
      cy.get(`${SORTABLE} ${DRAG_HANDLE}`).eq(1).drag(`${SORTABLE} ${DRAG_HANDLE}:eq(0)`);

      // Validación laxa basada en orden de aparición del texto
      cy.get(SORTABLE).then($box => {
        const txt = $box.text().replace(/\s+/g, ' ');
        const idx1 = txt.indexOf(c1);
        const idx2 = txt.indexOf(c2);
        expect(idx2, 'c2 existe').to.be.greaterThan(-1);
        expect(idx1, 'c1 existe').to.be.greaterThan(-1);
        expect(idx2, 'c2 debe aparecer antes que c1').to.be.lessThan(idx1);
      });
    });
  });

  it('Elimina componente arrastrándolo fuera del contenedor', () => {
    addNComponentsFromSelect(1).then(([c1]) => {
      cy.get(SORTABLE).should('contain', c1);
      removeLastComponentByDraggingOutside();
      cy.get(SORTABLE).should('not.contain', c1);
    });
  });

  // =========================================================
  // ========  REGLA DE NEGOCIO: unicidad por unidad  ========
  // =========================================================

  it('No permite más de una regla por unidad de negocio (Coca)', () => {
    // 1) Crear primera para Coca
    addNComponentsFromSelect(1);
    cy.get<HTMLInputElement>(NOMBRE_TX).clear().type(`Regla Coca ${RUN}`);
    cy.get<HTMLSelectElement>(UNIDAD_SEL).select('Coca', { force: true });
    clickGuardar();
    cy.wait('@guardarRegla').its('response.statusCode').should('be.oneOf', [200, 201]);

    // 2) Intentar crear otra para Coca
    cy.get(MODAL_ID).should('not.exist'); // modal se cerró
    cy.contains(/configuracion de codificacion de documentos/i).should('be.visible');
    // volver a abrir
    openModal();

    addNComponentsFromSelect(1);
    cy.get<HTMLInputElement>(NOMBRE_TX).clear().type(`Regla Coca DUP ${RUN}`);
    cy.get<HTMLSelectElement>(UNIDAD_SEL).select('Coca', { force: true });
    clickGuardar();

    // mensaje de negocio (ajusta al texto real de tu app)
    cy.contains(/ya existe.*unidad|única.*unidad|duplicad/i, { timeout: 10000 }).should('exist');
  });

  it('Permite crear regla en unidad diferente (Kiosko)', () => {
    addNComponentsFromSelect(1);
    cy.get<HTMLInputElement>(NOMBRE_TX).clear().type(`Regla Kiosko ${RUN}`);
    cy.get<HTMLSelectElement>(UNIDAD_SEL).select('Kiosko', { force: true });
    clickGuardar();
    cy.wait('@guardarRegla').its('response.statusCode').should('be.oneOf', [200, 201]);
  });
});
