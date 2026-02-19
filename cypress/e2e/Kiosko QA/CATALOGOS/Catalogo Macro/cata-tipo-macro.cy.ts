/// <reference types="cypress" />

describe('Catálogo de macros — crear desde el modal', () => {
  // ===== Selectores reales =====
  const BTN_NUEVO        = 'button[data-bs-target="\#modalMacro"]' as const;
  const MODAL            = '#modalMacro' as const;

  const SEL_UNIDAD       = '#tipoUnidad' as const;       // <select>
  const SEL_TIPO_MACRO   = '#tipoMacroModal' as const;   // <select> con data-codigo en <option>
  const SEL_ESTATUS      = '#estatus' as const;          // <select>

  // Código del macro: se calcula desde el <option data-codigo> del tipoMacro.
  // Si en tu HTML también existe un input deshabilitado, agrega su id aquí.

  const TXT_DESCRIPCION  = '#descripcionMacro' as const; // <textarea>
  const RADIOS_COLOR     = '#colorOptions .form-check-input' as const; // <input type="radio">
  const BTN_GUARDAR_ANY  = `${MODAL} button:has(#textoGuardar), ${MODAL} #textoGuardar` as const;

  const TBL_ROWS         = 'table tbody tr' as const;
  const EP_CREATE        = '**/CatalogoMacro/CreateCatalogoMacro*' as const;

  // ===== Helpers =====
  // Selecciona la primera opción válida (salta el value="")
  const selectFirstValid = (select: string) => {
    cy.get<HTMLSelectElement>(select).find('option').then(($opts: JQuery<HTMLOptionElement>) => {
      const valid = [...$opts].find(o => o.value && o.value.trim() !== '');
      if (!valid) throw new Error(`No hay opción válida en ${select}`);
      cy.get(select).select(valid.value);
    });
  };

  const typeDesc = (txt: string) =>
    cy.get<HTMLTextAreaElement>(TXT_DESCRIPCION).clear().type(txt, { delay: 0 });

  // Selecciona un color por value (hex) o por índice si no te importa el color exacto
  const pickColorByValue = (hex: string) =>
    cy.get<HTMLInputElement>(`${RADIOS_COLOR}[value="${hex}"]`).check({ force: true });

  const pickColorByIndex = (idx = 0) =>
    cy.get<HTMLInputElement>(RADIOS_COLOR).eq(idx).check({ force: true });

  const openModal = () => {
    cy.get(BTN_NUEVO).click({ force: true });
    cy.get(MODAL).should('be.visible');
  };

  // sufijo único para texto
  const RUN = Date.now().toString().slice(-6);

  beforeEach(() => {
    // Login cacheado y navegación directa (evita timeouts del menú)
    cy.session('login-kiosko', () => {
      cy.visit('/Login');
      cy.get<HTMLInputElement>('#correo').type('arte@tester.com');
      cy.get<HTMLInputElement>('#password').type('12345678');
      cy.get('#botonLogin').click();
      cy.url().should('include', '/Dashboard');
    });

    cy.visit('/CatalogoMacro');
    cy.contains('h1,h2,span', 'Catálogo de macros', { timeout: 20000 }).should('be.visible');

    cy.intercept('POST', EP_CREATE).as('crearMacro');
  });

  it('Crea un macro válido', () => {
    // filas antes
    let rowsBefore = 0;
    cy.get(TBL_ROWS).its('length').then(n => (rowsBefore = Number(n)));

    openModal();

    // selects (nativos)
    selectFirstValid(SEL_UNIDAD);
    selectFirstValid(SEL_TIPO_MACRO);
    selectFirstValid(SEL_ESTATUS);

    // descripción
    typeDesc(`Macro QA ${RUN} creado por Cypress TS`);

    // color (elige por value o por índice)
    pickColorByValue('00FFFF'); // Cian
    // pickColorByIndex(2);

    // guardar (el botón envuelve al <span id="textoGuardar">)
    cy.get(BTN_GUARDAR_ANY).click({ force: true });

    // status OK del backend
    cy.wait('@crearMacro').its('response.statusCode').should('be.oneOf', [200, 201, 204]);

    // modal cerrado y tabla creció
    cy.get(MODAL).should('not.be.visible');
    cy.get(TBL_ROWS, { timeout: 10000 })
      .its('length')
      .should(after => expect(Number(after)).to.be.greaterThan(rowsBefore));
  });

  it('Validaciones: no deja guardar vacío', () => {
    openModal();
    cy.get(BTN_GUARDAR_ANY).click({ force: true });

    // Mensajes de requerido (ajusta al texto real que muestre tu app)
    cy.contains(/unidad de negocio/i).parent().should('contain', /requerid|obligator/i);
    cy.contains(/tipo del macro/i).parent().should('contain', /requerid|obligator/i);
    cy.contains(/estatus/i).parent().should('contain', /requerid|obligator/i);
    cy.contains(/descripci[oó]n/i).parent().should('contain', /requerid|obligator/i);
  });
});
