/// <reference types="cypress" />

describe('Catálogo de Tipo de Macro - Validaciones', () => {
  // ===== Selectores =====
  const BTN_NUEVO   = 'button[data-bs-target="#modalTipoMacro"]' as const;
  const MODAL       = '#modalTipoMacro' as const;
  const INP_NOMBRE  = '#nombreTipoMacro' as const;
  const INP_CODIGO  = '#codigoTipoMacro' as const;
  const BTN_GUARDAR = '#btnGuardar' as const;
  const SPN_SPINNER = '#spinnerGuardar' as const;

  const EP_CREATE   = '**/CatalogoTipoMacro/CreateCatalogoTipoMacro*' as const;

  // ===== Helpers =====
  const openModal = () => {
    cy.get(BTN_NUEVO).first().click({ force: true });
    cy.get(MODAL, { timeout: 10000 }).should('be.visible');
  };

  const closeModal = () => {
    cy.get('body').then($b => {
      const $close = $b.find(`${MODAL} .btn-close, ${MODAL} button.close`);
      if ($close.length) cy.wrap($close).first().click({ force: true });
    });
    cy.get(MODAL).should('not.be.visible');
  };

  const type = (selector: `#${string}`, value: string) => {
    cy.get<HTMLInputElement>(selector).clear().type(value, { delay: 0 });
  };

  const checkInvalidByHTML5 = (selector: `#${string}`, expectedInvalid = true) => {
    cy.get(selector).then($el => {
      const valid = ($el[0] as HTMLInputElement).checkValidity();
      expect(valid).to.eq(!expectedInvalid);
    });
  };

  const RUN = Date.now().toString().slice(-6);

  // ===== Login + navegación directa =====
  beforeEach(() => {
    cy.session('login-kiosko', () => {
      cy.visit('/Login');
      cy.get<HTMLInputElement>('#correo').type('arte@tester.com');
      cy.get<HTMLInputElement>('#password').type('12345678');
      cy.get('#botonLogin').click();
      cy.url().should('include', '/Dashboard');
    });

    // Ir directo al catálogo (evita error de pageLoadTimeout)
    cy.visit('/CatalogoTipoMacro');
    cy.contains('h1,h2,span,button', 'Macro', { timeout: 20000 }).should('exist');

    // Interceptar creación
    cy.intercept('POST', EP_CREATE).as('crearMacro');
  });

  // ===== TESTS =====

  it('Modal abre vacío y se resetea', () => {
    openModal();
    cy.get<HTMLInputElement>(INP_NOMBRE).should('have.value', '');
    cy.get<HTMLInputElement>(INP_CODIGO).should('have.value', '');
    type(INP_NOMBRE, 'TEMP');
    type(INP_CODIGO, 'TEMP000001');
    closeModal();

    openModal();
    cy.get<HTMLInputElement>(INP_NOMBRE).should('have.value', '');
    cy.get<HTMLInputElement>(INP_CODIGO).should('have.value', '');
    closeModal();
  });

  it('Requeridos: no deja guardar vacío', () => {
    openModal();
    cy.get(BTN_GUARDAR).click();
    cy.contains(/nombre.*(obligatorio|requerido)/i).should('exist');
    cy.contains(/c[oó]digo.*(obligatorio|requerido)/i).should('exist');
  });

  it('maxlength: Nombre (100) y Código (10)', () => {
    openModal();
    type(INP_NOMBRE, 'X'.repeat(101));
    cy.get<HTMLInputElement>(INP_NOMBRE).invoke('val').should(v => {
      expect(String(v).length).to.be.at.most(100);
    });

    type(INP_CODIGO, 'A'.repeat(12));
    cy.get<HTMLInputElement>(INP_CODIGO).invoke('val').should(v => {
      expect(String(v).length).to.be.at.most(10);
    });

    closeModal();
  });

  it('pattern Código: solo [A-Z0-9]', () => {
    openModal();
    type(INP_CODIGO, 'abc123');   // inválido
    checkInvalidByHTML5(INP_CODIGO, true);

    type(INP_CODIGO, 'ABC-123');  // inválido
    checkInvalidByHTML5(INP_CODIGO, true);

    type(INP_CODIGO, 'MC' + RUN); // válido
    checkInvalidByHTML5(INP_CODIGO, false);
    closeModal();
  });

  it('Spinner durante guardar', () => {
    openModal();
    type(INP_NOMBRE, 'Macro Spinner ' + RUN);
    type(INP_CODIGO, ('MS' + RUN).slice(0, 10));

    cy.intercept('POST', EP_CREATE, req => {
      req.reply(res => {
        res.delay = 1200; // simula backend lento
        res.send({ statusCode: 201 });
      });
    }).as('crearDelay');

    cy.get(BTN_GUARDAR).click();
    cy.get(SPN_SPINNER).should('not.have.class', 'd-none');
    cy.wait('@crearDelay');
    cy.get(SPN_SPINNER).should('have.class', 'd-none');
    cy.get(MODAL).should('not.be.visible');
  });

  it('409 duplicado: mensaje y se limpia al corregir', () => {
    const nombre = 'MacroDup ' + RUN;
    const codigo = ('MD' + RUN).slice(0, 10);

    // Crear uno válido primero
    openModal();
    type(INP_NOMBRE, nombre);
    type(INP_CODIGO, codigo);
    cy.get(BTN_GUARDAR).click();
    cy.wait('@crearMacro').its('response.statusCode').should('be.oneOf', [200, 201, 204]);
    cy.get(MODAL).should('not.be.visible');

    // Simular duplicado
    cy.intercept('POST', EP_CREATE, {
      statusCode: 409,
      body: { field: 'Codigo', message: 'Código duplicado' }
    }).as('crear409');

    openModal();
    type(INP_NOMBRE, nombre);
    type(INP_CODIGO, codigo);
    cy.get(BTN_GUARDAR).click();
    cy.wait('@crear409');
    cy.contains(/c[oó]digo.*duplicado/i).should('exist');

    type(INP_CODIGO, (codigo + 'X').slice(0, 10));
    cy.contains(/c[oó]digo.*duplicado/i).should('not.exist');
    closeModal();
  });

  it('500 general: mensaje bajo formulario', () => {
    openModal();
    type(INP_NOMBRE, 'Macro Error ' + RUN);
    type(INP_CODIGO, ('ME' + RUN).slice(0, 10));

    cy.intercept('POST', EP_CREATE, { statusCode: 500 }).as('crear500');
    cy.get(BTN_GUARDAR).click();
    cy.wait('@crear500');
    cy.contains(/error|servidor|intente de nuevo/i).should('exist');

    type(INP_NOMBRE, 'Macro corregido');
    cy.contains(/error|servidor|intente de nuevo/i).should('not.exist');
    closeModal();
  });

  it('Flujo exitoso: cierra modal y aparece en tabla', () => {
    const nombre = 'Macro OK ' + RUN;
    const codigo = ('MO' + RUN).slice(0, 10);

    openModal();
    type(INP_NOMBRE, nombre);
    type(INP_CODIGO, codigo);
    cy.get(BTN_GUARDAR).click();

    cy.wait('@crearMacro').its('response.statusCode').should('be.oneOf', [200, 201, 204]);
    cy.get(MODAL).should('not.be.visible');
    cy.contains('table tbody td', nombre, { timeout: 10000 }).should('exist');
  });
});
