/// <reference types="cypress" />
Cypress.on('uncaught:exception', () => false);

describe('Catálogo de Procesos — creación masiva', () => {
  // ===== Selectores =====
  const BTN_NUEVO        = 'button[data-bs-target="#modalProceso"]' as const;
  const MODAL            = '#modalProceso' as const;

  const TXT_NOMBRE       = '#nombreProceso' as const;
  const SEL_UNIDAD       = '#tipoUnidad' as const;
  const TXT_CODIGO       = '#codigoProceso' as const;
  const SEL_OWNER        = '#ownerProceso' as const;
  const SEL_TIPO_MACRO   = '#tipoMacro' as const;
  const SEL_ESTATUS      = '#estatusProceso' as const;
  const TXT_DESCRIPCION  = '#descripcionProceso' as const;

  const BTN_GUARDAR_SPAN = '#textoGuardar' as const;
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

  // Sufijo único por corrida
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

  // ===== Caso masivo =====
  it('Crea 10 procesos válidos', () => {
    const unidades = ['Kiosko', 'Coca'];
    const macros   = ['Prueba01', 'Prueba02', 'Macro526926001', 'Macro526926002'];

    Cypress._.times(10, (i) => {
      openModal();

      // Nombre y código únicos
      const nombre = `Proceso QA ${RUN}${i + 1}`;
      const codigo = `PQA${RUN}${(i + 1).toString().padStart(2, '0')}`;

      typeGenerico(TXT_NOMBRE, nombre);
      typeGenerico(TXT_CODIGO, codigo);

      // Selects (rota entre opciones)
      selectByTextOrFirstValid(SEL_UNIDAD, unidades[i % unidades.length]);
      selectByTextOrFirstValid(SEL_OWNER, 'Arte');
      selectByTextOrFirstValid(SEL_TIPO_MACRO, macros[i % macros.length]);
      selectByTextOrFirstValid(SEL_ESTATUS, 'Activo');

      // Descripción
      typeDescripcion(`Descripción para el proceso QA automatizado ${RUN}, iteración ${i + 1}`);

      // Guardar
      clickGuardar();

      cy.wait('@crearProceso', { timeout: 20000 })
        .its('response.statusCode')
        .should('be.oneOf', [200, 201, 204]);

      // Confirma que el modal se cierre antes de seguir
      cy.get(MODAL).should('not.be.visible');
    });

    // (Opcional) Refrescar grilla con Buscar
    cy.get('body').then($b => {
      const btn = $b.find('button:contains("Buscar")');
      if (btn.length) cy.wrap(btn[0]).click({ force: true });
    });
  });
});
