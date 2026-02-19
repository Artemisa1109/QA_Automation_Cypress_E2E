/// <reference types="cypress" />
/// <reference types="@4tw/cypress-drag-drop" />
Cypress.on('uncaught:exception', () => false);

describe('Codificación de Documentos — Nueva Regla', () => {
  // ===== Selectores =====
  const MODAL_BTN    = 'button[data-bs-target="#modalCodificacion"]' as const;
  const MODAL_ID     = '#modalCodificacion' as const;

  const SEL_COMP     = '#componenteRegla' as const;
  const BTN_ADD_IMG  = 'img[alt="Agregar"]' as const;
  const SORTABLE     = '#sortableContainer' as const;
  const DRAG_HANDLE  = '.drag-handle' as const;

  // Ítem draggable (ajusta si tienes una clase/atributo específico)
  const ITEM =
    `${SORTABLE} .componente-item, ` +
    `${SORTABLE} [data-sortable-item], ` +
    `${SORTABLE} .sortable-item, ` +
    `${SORTABLE} .list-group-item, ` +
    `${SORTABLE} .d-flex`;

  const NOMBRE_TX    = '#nombreRegla' as const;
  const UNIDAD_SEL   = '#tipoUnidad' as const;
  const BTN_GUARDAR  = '#btnGuardar' as const;

  // destino para soltar fuera del contenedor
  const MAIN         = '#mainContent' as const;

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

  // Devuelve nombres de componentes como chainable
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

  // Asegura al menos n componentes (por defecto 3 para positivos)
  const addNComponentsFromSelect = (n: number = 3): Cypress.Chainable<string[]> =>
    getComponentNames().then(names => {
      if (names.length < n)
        throw new Error(`Se requieren al menos ${n} componentes en el select`);
      const picked = names.slice(0, n);
      return cy.wrap(picked).each((name: string) => {
        addComponentByText(name);
      }).then(() => cy.wrap(picked));
    });

  // Reordenar: mover 3ro a la 1ra posición usando el ítem completo (plugin drag-drop)
  const dragThirdItemToFirst = () => {
    cy.get(ITEM, { timeout: 10000 }).filter(':visible').should('have.length.at.least', 3);
    cy.get(ITEM).eq(0).then($target => {
      // @ts-expect-error método del plugin @4tw/cypress-drag-drop
      cy.get(ITEM).eq(2).drag($target, { force: true });
    });
  };

  // Eliminar: arrastra usando el handle y suelta dentro de #mainContent (fuera del sortable)
  const dragItemOutsideToMain = (itemIndex: number | 'last' = 'last') => {
    const pick = itemIndex === 'last' ? cy.get(ITEM).last() : cy.get(ITEM).eq(itemIndex as number);

    cy.get(SORTABLE).then($cont => {
      const cr = $cont[0].getBoundingClientRect();
      const startX = cr.left + Math.min(40, Math.max(10, cr.width / 4));
      const startY = cr.top  + Math.min(40, Math.max(10, cr.height / 4));

      cy.get(MAIN).then($main => {
        const mr = $main[0].getBoundingClientRect();
        const outX = mr.left + mr.width / 2;
        const outY = mr.top  + mr.height / 2;

        pick.then($item => {
          const handleEl = $item.find(DRAG_HANDLE).get(0) ?? $item[0];

          cy.wrap(handleEl)
            .trigger('pointerover', { force: true })
            .trigger('mouseover',   { force: true })
            .trigger('pointerdown', { button: 0, clientX: startX, clientY: startY, force: true })
            .trigger('mousedown',   { button: 0, clientX: startX, clientY: startY, force: true });

          // mover hacia #mainContent y soltar
          cy.get('body')
            .trigger('mousemove',   { clientX: cr.right + 50, clientY: startY, force: true })
            .trigger('pointermove', { clientX: cr.right + 50, clientY: startY, force: true });

          cy.get(MAIN)
            .trigger('mousemove',   { clientX: outX, clientY: outY, force: true })
            .trigger('pointermove', { clientX: outX, clientY: outY, force: true })
            .trigger('mouseup',     { force: true })
            .trigger('pointerup',   { force: true });
        });
      });
    });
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

    cy.visit('/ConfiguracionCodificacionDocumento');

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

    cy.get(MODAL_BTN).click({ force: true });
    cy.get(MODAL_ID).should('be.visible');
  });

  // =========================================================
  // ===============  ESCENARIOS NEGATIVOS  ==================
  // =========================================================
  it('No permite guardar con campos vacíos', () => {
    clickGuardar();
    cy.get(':invalid').should('have.length.greaterThan', 0);
    cy.get(UNIDAD_SEL).then($el => expect(($el[0] as HTMLSelectElement).checkValidity()).to.be.false);
    cy.get(NOMBRE_TX).then($el => expect(($el[0] as HTMLInputElement).checkValidity()).to.be.false);
    cy.get(SEL_COMP).then($el => expect(($el[0] as HTMLSelectElement).checkValidity()).to.be.false);

    cy.wait(3000); // observar
  });

  it('Unidad seleccionada pero sin nombre ni componentes → no guarda', () => {
    selectFirstValid(UNIDAD_SEL, 'Kiosko');
    clickGuardar();
    cy.get(NOMBRE_TX).then($el => {
      const valid = ($el[0] as HTMLInputElement).checkValidity();
      expect(valid).to.be.false;
    });

    cy.wait(3000); // observar
  });

  // =========================================================
  // ===============  ESCENARIOS FUNCIONALES  ================
  // =========================================================
  it('Agrega tres componentes al sortable (mínimo requerido)', () => {
    addNComponentsFromSelect(3).then(list => {
      list.forEach(txt => cy.get(SORTABLE).should('contain', txt));
    });

    cy.wait(3000); // observar
  });

  it('Permite reordenar (mover el 3ro a la 1ra posición)', () => {
    addNComponentsFromSelect(3).then(([c1, c2]) => {
      dragThirdItemToFirst();

      // Validación de orden (c2 debe quedar antes que c1 tras mover el 3ro al inicio)
      cy.get(SORTABLE).then($box => {
        const txt = $box.text().replace(/\s+/g, ' ');
        const i1 = txt.indexOf(c1);
        const i2 = txt.indexOf(c2);
        expect(i1).to.be.greaterThan(-1);
        expect(i2).to.be.greaterThan(-1);
        expect(i2).to.be.lessThan(i1);
      });
    });

    cy.wait(3000); // observar
  });

  it('Elimina componente arrastrándolo fuera (#mainContent)', () => {
    addNComponentsFromSelect(3).then(list => {
      const last = list[list.length - 1];
      cy.get(SORTABLE).should('contain', last);

      dragItemOutsideToMain('last');

      cy.get(SORTABLE).should('not.contain', last);
    });

    cy.wait(3000); // observar
  });

  // =========================================================
  // ========  REGLA DE NEGOCIO: unicidad por unidad  ========
  // =========================================================
  it('No permite más de una regla por unidad de negocio (Coca)', () => {
    addNComponentsFromSelect(3);
    cy.get<HTMLInputElement>(NOMBRE_TX).clear().type(`Regla Coca ${RUN}`);
    cy.get<HTMLSelectElement>(UNIDAD_SEL).select('Coca', { force: true });
    clickGuardar();
    //cy.wait('@guardarRegla').its('response.statusCode').should('be.oneOf', [200, 201]);

    cy.get(MODAL_ID).should('not.exist');
    cy.get(MODAL_BTN).click({ force: true });
    cy.get(MODAL_ID).should('be.visible');

    addNComponentsFromSelect(3);
    cy.get<HTMLInputElement>(NOMBRE_TX).clear().type(`Regla Coca DUP ${RUN}`);
    cy.get<HTMLSelectElement>(UNIDAD_SEL).select('Coca', { force: true });
    clickGuardar();

    cy.contains(/ya existe.*unidad|única.*unidad|duplicad/i, { timeout: 10000 }).should('exist');

    cy.wait(3000); // observar
  });

  it('Permite crear regla en unidad diferente (Kiosko)', () => {
    addNComponentsFromSelect(3);
    cy.get<HTMLInputElement>(NOMBRE_TX).clear().type(`Regla Kiosko ${RUN}`);
    cy.get<HTMLSelectElement>(UNIDAD_SEL).select('Kiosko', { force: true });
    clickGuardar();
    //cy.wait('@guardarRegla').its('response.statusCode').should('be.oneOf', [200, 201]);

    cy.wait(3000); // observar
  });
});
