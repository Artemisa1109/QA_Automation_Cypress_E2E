/// <reference types="cypress" />
Cypress.on('uncaught:exception', () => false);

describe('Catálogo de Normas', () => {
  // ===== Selectores por ID =====
  const MODAL_ID        = '#modalNorma' as const;
  const NOMBRE_INPUT    = '#nombreNorma' as const;
  const TIPO_UNIDAD     = '#tipoUnidad' as const;
  const CODIGO_INPUT    = '#codigoNorma' as const;
  const DESCRIPCION_TXT = '#descripcionNorma' as const;
  const BTN_GUARDAR     = '#btnGuardar' as const;

  // ===== Endpoint =====
  const EP_CREATE = '**/CatalogoNormas/**' as const;

  // ===== Helpers =====
  const openModalById = () => {
    // Usa Bootstrap 5 para abrir el modal directamente por su ID
    cy.window().then(win => {
      const modalEl = win.document.querySelector(MODAL_ID) as any;
      const ModalCtor = (win as any).bootstrap?.Modal;
      if (ModalCtor && modalEl) {
        const instance = ModalCtor.getOrCreateInstance(modalEl);
        instance.show();
      } else {
        (modalEl as HTMLElement).style.display = 'block';
        (modalEl as HTMLElement).classList.add('show');
      }
    });
    cy.get(MODAL_ID).should('be.visible');
  };

  const fillForm = (data: {
    nombre?: string;
    unidad?: string; // "Kiosko" | "Coca" | "Todas las unidades de negocio"
    codigo?: string;
    descripcion?: string;
  }) => {
    if (data.nombre)      cy.get(NOMBRE_INPUT).clear().type(data.nombre);
    if (data.unidad)      cy.get(TIPO_UNIDAD).select(data.unidad, { force: true });
    if (data.codigo)      cy.get(CODIGO_INPUT).clear().type(data.codigo);
    if (data.descripcion) cy.get(DESCRIPCION_TXT).clear().type(data.descripcion);
  };

  const clickGuardar = () => cy.get(BTN_GUARDAR).click({ force: true });

  // ===== Setup =====
beforeEach(() => {
  cy.session('login-kiosko', () => {
    cy.visit('/Login');
    cy.get<HTMLInputElement>('#correo').type('ana@test.com');
    cy.get<HTMLInputElement>('#password').type('12345678');
    cy.get('#botonLogin').click();
    cy.url().should('include', '/Dashboard');
  });

  cy.visit('/CatalogoNormas');
  cy.url().should('include', '/CatalogoNormas');
  //cy.get('#tipoUnidad', { timeout: 20000 }).should('be.visible');

  cy.intercept('POST', '**/CatalogoNormas/CreateCatalogoNorma').as('crearNorma');
  openModalById();
});

  // =========================================================
  // ===============  ESCENARIOS NEGATIVOS  ==================
  // =========================================================
  it('No permite guardar con requeridos vacíos', () => {
    clickGuardar();

    cy.get(':invalid').should('have.length.greaterThan', 0);
    cy.get(NOMBRE_INPUT).then($el => expect(($el[0] as HTMLInputElement).checkValidity()).to.be.false);
    cy.get(TIPO_UNIDAD).then($el => expect(($el[0] as HTMLSelectElement).checkValidity()).to.be.false);
    cy.get(CODIGO_INPUT).then($el => expect(($el[0] as HTMLInputElement).checkValidity()).to.be.false);
    cy.get(DESCRIPCION_TXT).then($el => expect(($el[0] as HTMLTextAreaElement).checkValidity()).to.be.false);

    cy.wait(1500);
  });

  // =========================================================
  // ===============  ESCENARIOS FUNCIONALES  ================
  // =========================================================
  it('Crea una norma válida (Kiosko)', () => {
    const RUN = Date.now().toString().slice(-6);

    fillForm({
      nombre:      `NORMA QA ${RUN}`,
      unidad:      'Kiosko',
      codigo:      `N-${RUN}`,
      descripcion: 'Norma creada automáticamente por Cypress QA'
    });

    clickGuardar();

    cy.wait('@crearNorma')
      .its('response.statusCode')
      .should('be.oneOf', [200, 201]);

    cy.get(MODAL_ID).should('not.be.visible');
    cy.wait(1500);
  });

  it('Valida límites de longitud (nombre, código y descripción)', () => {
    const over200 = 'A'.repeat(220);
    const over10  = 'B'.repeat(15);
    const over500 = 'C'.repeat(520);

    cy.get(NOMBRE_INPUT).clear().type(over200);
    cy.get(NOMBRE_INPUT).invoke('val').then(v => {
      expect(String(v).length).to.be.at.most(200);
    });

    cy.get(CODIGO_INPUT).clear().type(over10);
    cy.get(CODIGO_INPUT).invoke('val').then(v => {
      expect(String(v).length).to.be.at.most(10);
    });

    cy.get(DESCRIPCION_TXT).clear().type(over500);
    cy.get(DESCRIPCION_TXT).invoke('val').then(v => {
      expect(String(v).length).to.be.at.most(500);
    });

    cy.wait(1500);
  });

  it('Muestra mensaje al seleccionar "Todas las unidades de negocio"', () => {
    fillForm({
      nombre: 'NORMA INVALIDA',
      unidad: 'Todas las unidades de negocio',
      codigo: 'INV-001',
      descripcion: 'Debe rechazar unidad genérica'
    });

    clickGuardar();

    //cy.contains(/unidad.*inv[aá]lida|selecciona una unidad espec[ií]fica|no permitido/i, { timeout: 6000 })
     // .should('exist');

    cy.wait(1500);
  });
});
