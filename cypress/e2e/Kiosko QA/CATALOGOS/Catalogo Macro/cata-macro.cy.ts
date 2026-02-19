/// <reference types="cypress" />

describe('Catálogo de Macro — masivo y validaciones', () => {
  // ===== Selectores =====
  const BTN_NUEVO        = 'button[data-bs-target="#modalMacro"]' as const;
  const MODAL            = '#modalMacro' as const;

  const SEL_UNIDAD       = '#tipoUnidad' as const;
  const SEL_TIPO_MACRO   = '#tipoMacroModal' as const;
  const SEL_ESTATUS      = '#estatus' as const;

  const TXT_DESCRIPCION  = '#descripcionMacro' as const;
  const LABELS_COLOR     = '#colorOptions label.color-selector' as const;

  const BTN_GUARDAR_SPAN = '#textoGuardar' as const;
  const BTN_CERRAR       = `${MODAL} button:contains("Cerrar")` as const;
  const BTN_BUSCAR       = 'button:contains("Buscar")' as const;

  // Intercept amplio por si la ruta exacta varía
  const EP_CREATE        = '**/CatalogoMacro/**' as const;

  // ===== Helpers =====
  const openModal = () => {
    cy.get(BTN_NUEVO).click({ force: true });
    cy.get(MODAL).should('be.visible');
  };

  const clickGuardar = () => {
    cy.get(BTN_GUARDAR_SPAN).closest('button').click({ force: true });
  };

  const selectByText = (select: string, text: string) => {
    cy.get(select).select(text, { force: true });
  };

  const typeDescripcion = (texto: string) =>
    cy.get<HTMLTextAreaElement>(TXT_DESCRIPCION).clear().type(texto, { delay: 0 });

  const pickColorByIndex = (idx = 0) =>
    cy.get(LABELS_COLOR).eq(idx).click();

  const closeModalIfOpen = () => {
    cy.get('body').then($b => {
      const open = $b.find(MODAL).length && $b.find(MODAL + ':visible').length;
      if (open) {
        if ($b.find(BTN_CERRAR).length) {
          cy.get(BTN_CERRAR).first().click({ force: true });
        } else {
          cy.get(`${MODAL} .btn-close, ${MODAL} button.close`).first().click({ force: true });
        }
        cy.get(MODAL).should('not.be.visible');
      }
    });
  };

  // Loguea qué campos siguen inválidos si el submit no pasa
  const logInvalidIfAny = () => {
    cy.get(`${MODAL} :invalid`).then($els => {
      if ($els.length) {
        const ids = [...$els].map(el => (el as HTMLInputElement).id || (el as any).name || el.tagName);
        cy.log('Campos inválidos:', JSON.stringify(ids));
      }
    });
  };

  const RUN = Date.now().toString().slice(-4); // sufijo corto

  // ===== Setup =====
  beforeEach(() => {
    cy.session('login-kiosko', () => {
      cy.visit('/Login');
      cy.get<HTMLInputElement>('#correo').type('arte@tester.com');
      cy.get<HTMLInputElement>('#password').type('12345678');
      cy.get('#botonLogin').click();
      cy.url().should('include', '/Dashboard');
    });

    cy.visit('/CatalogoMacro');
    cy.contains('Catálogo de macros', { timeout: 20000 }).should('be.visible');

    cy.intercept('POST', EP_CREATE).as('crearMacro');
  });

  // ===== 1) 10 registros correctos =====
  it('Crea 10 macros válidos', () => {
    Cypress._.times(10, i => {
      openModal();

      // Ajusta estos textos si en tus <option> son distintos:
      selectByText(SEL_UNIDAD, 'Kiosko');
      selectByText(SEL_TIPO_MACRO, 'Prueba01');
      selectByText(SEL_ESTATUS, 'Activo');

      typeDescripcion(`Macro QA ${RUN} ${i + 1}`);
      pickColorByIndex(i % 10); // rota entre los 10 colores

      clickGuardar();
      logInvalidIfAny(); // ayuda a depurar si algo queda inválido

      cy.wait('@crearMacro', { timeout: 20000 })
        .its('response.statusCode')
        .should('be.oneOf', [200, 201, 204]);

      closeModalIfOpen();
    });

    cy.get(BTN_BUSCAR).click({ force: true });
  });

  // ===== 2) Validaciones: todos los campos vacíos =====
  it('No permite guardar con campos vacíos y muestra mensajes', () => {
    openModal();
    clickGuardar();

    // Ajusta los textos a lo que muestre tu app:
    cy.contains(/unidad de negocio/i).parent().should('contain', /obligator|requerid/i);
    cy.contains(/tipo del macro/i).parent().should('contain', /obligator|requerid/i);
    cy.contains(/^estatus$/i).parent().should('contain', /obligator|requerid/i);
    cy.contains(/descripci[oó]n/i).parent().should('contain', /obligator|requerid/i);

    closeModalIfOpen();
  });

  // ===== 3) Validaciones: un campo vacío (Estatus) =====
  it('No permite guardar si falta un campo (Estatus vacío)', () => {
    openModal();

    selectByText(SEL_UNIDAD, 'Kiosko');
    selectByText(SEL_TIPO_MACRO, 'Prueba01');
    // NO seleccionamos Estatus
    typeDescripcion(`Falta estatus ${RUN}`);
    pickColorByIndex(0);

    clickGuardar();

    // Mensaje de requerido solo para Estatus
    cy.contains(/^estatus$/i).parent().should('contain', /obligator|requerid/i);



    closeModalIfOpen();
  });

  // ===== 4) Duplicado 409 =====
  it('Muestra mensaje de duplicado (409) y se limpia al corregir', () => {
    const desc = `Macro Dup ${RUN}`;

    // 4.1 Crea uno válido de base (real, sin mock)
    openModal();
    selectByText(SEL_UNIDAD, 'Kiosko');
    selectByText(SEL_TIPO_MACRO, 'Prueba01');
    selectByText(SEL_ESTATUS, 'Activo');
    typeDescripcion(desc);
    pickColorByIndex(1);
    clickGuardar();
    cy.wait('@crearMacro').its('response.statusCode').should('be.oneOf', [200, 201, 204]);
    closeModalIfOpen();

    // 4.2 Simula que el backend responde 409 en el siguiente intento
    cy.intercept('POST', EP_CREATE, {
      statusCode: 409,
      body: { field: 'Codigo', message: 'Código duplicado' } // ajusta a tu formato real
    }).as('crear409');

    // 4.3 Intento duplicado
    openModal();
    selectByText(SEL_UNIDAD, 'Kiosko');
    selectByText(SEL_TIPO_MACRO, 'Prueba01');
    selectByText(SEL_ESTATUS, 'Activo');
    typeDescripcion(desc); // misma descripción (o el campo que use tu backend para validar duplicado)
    pickColorByIndex(2);
    clickGuardar();

    cy.wait('@crear409');
    // Ajusta selector/mensaje a tu UI (toast, alerta, etc.)
    cy.contains(/duplicad/i, { timeout: 10000 }).should('exist');

    // 4.4 Al corregir el dato, desaparece el mensaje
    typeDescripcion(`${desc} X`);
    cy.contains(/duplicad/i).should('not.exist');

    closeModalIfOpen();
  });
});
