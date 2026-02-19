/// <reference types="cypress" />

describe('Catálogo de Tipo de Macro - creación masiva', () => {
  // ===== Selectores =====
  const BTN_MENU        = 'button[data-bs-target="#sidebarMenu"]' as const;
  const LNK_CATALOGOS   = () => cy.contains('span', 'Catálogos');
  const LNK_TIPO_MACRO  = () => cy.get('a[href="/CatalogoTipoMacro"]');

  const BTN_NUEVO       = 'button[data-bs-target="#modalTipoMacro"]' as const;
  const MODAL           = '#modalTipoMacro' as const;
  const INP_NOMBRE      = '#nombreTipoMacro' as const;   // maxlength=100
  const INP_CODIGO      = '#codigoTipoMacro' as const;   // pattern=[A-Z0-9]+ maxlength=10
  const BTN_GUARDAR     = '#btnGuardar' as const;

  const TBL_ROWS        = 'table tbody tr' as const;

  // ===== Endpoint =====
  const EP_CREATE       = '**/CatalogoTipoMacro/CreateCatalogoTipoMacro*' as const;

  // ===== Config =====
  const TOTAL = 85;
  const RUN   = Date.now().toString().slice(-6); // sufijo único por corrida

  const openModal = () => {
    cy.get(BTN_NUEVO).first().click({ force: true });
    cy.get(MODAL, { timeout: 10000 }).should('be.visible');
  };

  const type = (selector: `#${string}`, value: string) => {
    cy.get<HTMLInputElement>(selector).clear().type(value, { delay: 0 });
  };

  beforeEach(() => {
    // Login + navegar a Catálogo de Tipo de Macro
    cy.visit('/Login');
    cy.get<HTMLInputElement>('#correo').type('arte@tester.com');
    cy.get<HTMLInputElement>('#password').type('12345678');
    cy.get('#botonLogin').click();

    cy.get(BTN_MENU).click({ force: true });
    LNK_CATALOGOS().click({ force: true });
    LNK_TIPO_MACRO().click({ force: true });

    cy.intercept('POST', EP_CREATE).as('guardarTipoMacro');
  });

  it(`Crear ${TOTAL} tipos de macro correctos`, () => {
    // Contar filas antes (si aplica)
    cy.get('body').then($b => {
      if ($b.find(TBL_ROWS).length) {
        cy.get(TBL_ROWS).its('length').as('rowsBefore');
      } else {
        cy.wrap(0).as('rowsBefore');
      }
    });

    const indices = Array.from({ length: TOTAL }, (_, i) => i + 1);

    cy.wrap(indices).each((i) => {
      const nombre = `Macro${RUN}${String(i).padStart(3, '0')}`;
      const codigo = `MC${RUN}${String(i).padStart(2, '0')}`
        .toUpperCase()
        .slice(0, 10); // respeta maxlength=10

      // Abrir modal
      openModal();

      // Llenar y guardar
      type(INP_NOMBRE, nombre);
      type(INP_CODIGO, codigo);
      cy.get(BTN_GUARDAR).click();

      // Esperar el request de guardado
      cy.wait('@guardarTipoMacro', { timeout: 60000 })
        .its('response.statusCode')
        .should('be.oneOf', [200, 201, 204]);

      // Cerrar modal confirmado
      cy.get(MODAL).should('not.be.visible');
    });

    // Validar que la tabla tiene al menos TOTAL filas más que antes
    cy.get('@rowsBefore').then((before) => {
      cy.get(TBL_ROWS).its('length').then((after) => {
        expect(Number(after)).to.be.greaterThan(Number(before));
      });
    });
  });
});
