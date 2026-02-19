/// <reference types="cypress" />
Cypress.on('uncaught:exception', (err, runnable) => {
  // returning false here prevents Cypress from
  // failing the test
  return false
})

describe('Catálogo de Procesos — crear desde el modal', () => {
  // ===== Selectores =====
  const BTN_NUEVO        = 'button[data-bs-target="#modalProceso"]' as const; // Botón "Nuevo Proceso"
  const MODAL            = '#modalProceso' as const;                          // Modal contenedor

  const TXT_NOMBRE       = '#nombreProceso' as const;         // Input nombre
  const SEL_UNIDAD       = '#tipoUnidad' as const;            // Select Unidad de negocio
  const TXT_CODIGO       = '#codigoProceso' as const;         // Input código
  const SEL_OWNER        = '#ownerProceso' as const;          // Select dueño
  const SEL_TIPO_MACRO   = '#tipoMacro' as const;             // Select tipo macro
  const SEL_ESTATUS      = '#estatusProceso' as const;        // Select estatus
  const TXT_DESCRIPCION  = '#descripcionProceso' as const;    // Textarea descripción

  const BTN_GUARDAR_SPAN = '#textoGuardar' as const;          // <span> dentro del botón Guardar

  const EP_CREATE        = '**/CatalogoProceso/CreateCatalogoProceso*' as const;

  // ===== Helpers =====
  const openModal = () => {
    cy.get(BTN_NUEVO).click({ force: true });
    cy.get(MODAL).should('be.visible');
  };

  const clickGuardar = () => {
    cy.get(BTN_GUARDAR_SPAN).closest('button').click({ force: true });
  };

  const selectByTextOrFirstValid = (select: string, text: string) => {
    cy.get<HTMLSelectElement>(select).then($sel => {
      const options = Array.from($sel[0].options);
      const hasText = options.some(o => o.text.trim() === text);
      if (hasText) {
        cy.get(select).select(text, { force: true });
      } else {
        const firstValid = options.find(o => o.value && o.value.trim() !== '');
        if (!firstValid) throw new Error(`No hay opción válida en ${select}`);
        cy.get(select).select(firstValid.value, { force: true });
      }
    });
  };

  const typeDescripcion = (texto: string) =>
    cy.get(TXT_DESCRIPCION).clear().type(texto, { delay: 0 });

  const typeGenerico = (selector: string, texto: string) =>
    cy.get<HTMLInputElement>(selector).clear().type(texto, { delay: 0 });

  // Sufijo único para nombres/códigos
  const RUN = Date.now().toString().slice(-6);

  // ===== Setup =====
  beforeEach(() => {
    cy.session('login-kiosko', () => {
      cy.visit('/Login');
      cy.get<HTMLInputElement>('#correo').type('arte@tester.com');
      cy.get<HTMLInputElement>('#password').type('12345678');
      cy.get('#botonLogin').click();
      cy.url().should('include', '/Dashboard');
    });

    cy.visit('/CatalogoProceso');
    cy.contains('Catálogo de Procesos', { timeout: 20000 }).should('be.visible');

    cy.intercept('POST', EP_CREATE).as('crearProceso');
  });

  // ===== Caso base =====
  it('Crea un proceso válido con todos los campos', () => {
    openModal();

    // Nombre y código
    typeGenerico(TXT_NOMBRE, `Proceso QA ${RUN}`);
    typeGenerico(TXT_CODIGO, `PQA${RUN}`);

    // Selects
    selectByTextOrFirstValid(SEL_UNIDAD, 'Kiosko');
    selectByTextOrFirstValid(SEL_OWNER, 'Arte');
    selectByTextOrFirstValid(SEL_TIPO_MACRO, 'Prueba01');
    selectByTextOrFirstValid(SEL_ESTATUS, 'Activo');

    // Descripción
    typeDescripcion(`Proceso de prueba automatizada creado con Cypress ${RUN}`);

    // Guardar
    clickGuardar();

    // Validar backend
    cy.wait('@crearProceso').its('response.statusCode').should('be.oneOf', [200, 201, 204]);

    // Verificar que el modal se cierre
    cy.get(MODAL).should('not.be.visible');
  });
});
