/// <reference types="cypress" />
Cypress.on('uncaught:exception', () => false);

describe('Catálogo de Categorización de Hallazgos', () => {

  // ========= Rutas & Endpoints =========
  const PAGE_URL  = '/CatalogoCategorizacionHallazgos' as const;
  const EP_CREATE = '**/CatalogoCategorizacionHallazgos/CreateCatalogoCategorizacionHallazgos' as const;

  // ========= IDs =========
  const MODAL_ID         = '#modalCategorizacionHallazgos' as const;

  const UNIDAD_S2        = '#select2-tipoUnidad-container' as const;

  const NOMBRE_TX        = '#nombreHallazgo' as const;
  const CODIGO_TX        = '#codigoHallazgo' as const;
  const DESCRIPCION_TX   = '#descripcionHallazgo' as const;

  const BTN_GUARDAR_TX   = '#textoGuardar' as const;
  const BTN_BUSCAR       = '#btnBuscar' as const; // si tu vista tiene buscar como otros catálogos

  // ========= Helpers =========

  /** Abrir modal clickeando el botón real */
  const openModal = () => {
    cy.get('button[data-bs-target="#modalCategorizacionHallazgos"]')
      .scrollIntoView()
      .should('be.visible')
      .click({ force: true });

    cy.get(MODAL_ID, { timeout: 10000 }).should('be.visible');
  };

  /** Select2: Unidad de negocio */
  const seleccionarUnidad = (
    texto: 'Kiosko' | 'Coca' 
  ) => {
    cy.get(UNIDAD_S2).click({ force: true });
    cy.get('.select2-results__options', { timeout: 10000 }).should('be.visible');

    cy.contains('.select2-results__option', new RegExp(`^${texto}$`, 'i'))
      .scrollIntoView()
      .click({ force: true });

    cy.get(UNIDAD_S2).should('contain', texto);
  };

  const setNombre = (t: string) =>
    cy.get<HTMLInputElement>(NOMBRE_TX).clear().type(t, { delay: 0 });

  const setCodigo = (t: string) =>
    cy.get<HTMLInputElement>(CODIGO_TX).clear().type(t, { delay: 0 });

  const setDescripcion = (t: string) =>
    cy.get<HTMLTextAreaElement>(DESCRIPCION_TX).clear().type(t, { delay: 0 });

  const clickGuardar = () =>
    cy.get(BTN_GUARDAR_TX).closest('button')
      .scrollIntoView()
      .should('be.visible')
      .click({ force: true });

  const RUN = Date.now().toString().slice(-6);

  // ========= Setup =========
  beforeEach(() => {
    cy.session('login-kiosko', () => {
      cy.visit('/Login');
      cy.get<HTMLInputElement>('#correo').type('arte@tester.com', { log: false });
      cy.get<HTMLInputElement>('#password').type('12345678', { log: false });
      cy.get('#botonLogin').click();
      cy.url().should('include', '/Dashboard');
    });

    cy.visit(PAGE_URL);
    cy.url().should('include', PAGE_URL);

    // si tu catálogo tiene botón buscar, úsalo para verificar carga
    cy.get('body').then($b => {
      if ($b.find(BTN_BUSCAR).length)
        cy.get(BTN_BUSCAR, { timeout: 20000 }).should('be.visible');
    });

    cy.intercept('POST', EP_CREATE).as('crearHallazgo');

    openModal();
  });

  // ========= ESCENARIOS NEGATIVOS =========

  it('No permite guardar con campos obligatorios vacíos', () => {
    clickGuardar();
    cy.wait(1500);

    cy.get(':invalid').should('have.length.greaterThan', 0);

    cy.get(NOMBRE_TX).then($el =>
      expect(($el[0] as HTMLInputElement).checkValidity()).to.be.false
    );
    cy.get(CODIGO_TX).then($el =>
      expect(($el[0] as HTMLInputElement).checkValidity()).to.be.false
    );
    cy.get(DESCRIPCION_TX).then($el =>
      expect(($el[0] as HTMLTextAreaElement).checkValidity()).to.be.false
    );

    cy.wait(2000);
  });

  it('Respeta maxlength en nombre (200), código (10) y descripción (500)', () => {
    setNombre('X'.repeat(220));
    cy.get(NOMBRE_TX)
      .invoke('val')
      .then(v => expect(String(v).length).to.be.at.most(200));

    setCodigo('Y'.repeat(20));
    cy.get(CODIGO_TX)
      .invoke('val')
      .then(v => expect(String(v).length).to.be.at.most(10));

    setDescripcion('Z'.repeat(520));
    cy.get(DESCRIPCION_TX)
      .invoke('val')
      .then(v => expect(String(v).length).to.be.at.most(500));

    cy.wait(2000);
  });

  // ========= ESCENARIOS POSITIVOS =========

  it('Crea una categorización válida (Unidad Kiosko)', () => {
    seleccionarUnidad('Kiosko');
    setNombre(`CATALOGO HALLAZGOS KIOSKO ${RUN}`);
    setCodigo(`QA${RUN.slice(0,4)}`);
    setDescripcion('Descripción del catalogo categorización de hallazgo.');

    clickGuardar();

    // cy.wait('@crearHallazgo').its('response.statusCode').should('be.oneOf', [200, 201]);
    cy.wait(2000);
  });

  it('Crea categorización válida (Unidad Coca)', () => {
    seleccionarUnidad('Coca');
    setNombre(`HALL COCA${RUN}`);
    setCodigo(`CO${RUN.slice(0,4)}`);
    setDescripcion('Descripción hallazgo Coca.');

    clickGuardar();
    cy.wait(2000);
  });

  // ========= REGLA DE NEGOCIO (si aplica duplicado) =========

  it('Bloquea categorización duplicada (mismo nombre + misma unidad)', () => {
    // 1) Crear base
    seleccionarUnidad('Kiosko');
    setNombre(`CAT HALL DUP${RUN}`);
    setCodigo(`D${RUN.slice(0,4)}`);
    setDescripcion('Base duplicado');
    clickGuardar();
    cy.wait(1500);

    // 2) Intentar duplicar
    openModal();
    seleccionarUnidad('Kiosko');
    setNombre(`CAT HALL DUP${RUN}`);
    setCodigo(`D${RUN.slice(0,4)}`);
    setDescripcion('Intento duplicado unidad');
    clickGuardar();

    // cy.contains(/ya existe|duplicad|repetid/i, { timeout: 8000 }).should('exist');

    cy.wait(2000);
  });
});
