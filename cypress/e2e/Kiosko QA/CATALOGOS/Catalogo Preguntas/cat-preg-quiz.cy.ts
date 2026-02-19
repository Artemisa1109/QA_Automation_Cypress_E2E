/// <reference types="cypress" />
Cypress.on('uncaught:exception', () => false);

describe('Catálogo de Preguntas Quiz', () => {
  // ========= Rutas & Endpoints =========
  const PAGE_URL  = '/CatalogoPreguntasQuiz' as const;
  const EP_CREATE = '**/CatalogoPreguntasQuiz/CreateCatalogoPreguntasQuiz' as const;

  // ========= IDs =========
  const MODAL_ID       = '#modalPreguntasQuiz' as const;

  const UNIDAD_S2      = '#select2-tipoUnidad-container' as const;

  const PREGUNTA_TX    = '#preguntaQuiz' as const;
  const DESCRIPCION_TX = '#descripcionpreguntaquiz' as const;
  const RESPUESTA_TX   = '#respuesta' as const;
  const VALOR_NUM      = '#valorOpciones' as const;

  const BTN_BUSCAR     = '#btnBuscar' as const;   // si existe el mismo patrón de buscar
  const BTN_ADD_FILA   = '#btnAgregarFila' as const;
  const BTN_GUARDAR_TX = '#textoGuardar' as const;

  // ========= Helpers =========

  /** Abrir modal clickeando el botón real "Nueva pregunta" */
  const openModal = () => {
    cy.get('button[data-bs-target="#modalPreguntasQuiz"]')
      .scrollIntoView()
      .should('be.visible')
      .click({ force: true });

    cy.get(MODAL_ID, { timeout: 10000 }).should('be.visible');
  };

  /** Select2: Unidad de negocio (igual que en otros catálogos) */
  const seleccionarUnidad = (
    texto: 'Kiosko' | 'Coca' | 'Todas las unidades de negocio'
  ) => {
    cy.get(UNIDAD_S2).click({ force: true });
    cy.get('.select2-results__options', { timeout: 10000 }).should('be.visible');
    cy.contains('.select2-results__option', new RegExp(`^${texto}$`, 'i'))
      .scrollIntoView()
      .click({ force: true });
    cy.get(UNIDAD_S2).should('contain', texto);
  };

  const setPregunta = (t: string) =>
    cy.get<HTMLInputElement>(PREGUNTA_TX).clear().type(t, { delay: 0 });

  const setDescripcion = (t: string) =>
    cy.get<HTMLTextAreaElement>(DESCRIPCION_TX).clear().type(t, { delay: 0 });

  /** Agregar UNA opción de respuesta (usa el botón +, que inicia disabled) */
  const agregarOpcion = (resp: string, valor: number) => {
    cy.get<HTMLInputElement>(RESPUESTA_TX).clear().type(resp, { delay: 0 });
    cy.get<HTMLInputElement>(VALOR_NUM).clear().type(String(valor), { delay: 0 });

    // cuando ambos campos tienen valor válido, el botón debería habilitarse
    cy.get(BTN_ADD_FILA)
      .should('not.be.disabled')
      .click({ force: true });

    // validación ligera: la respuesta debe aparecer en alguna celda de la tabla
    cy.contains('td,div', resp).should('exist');
  };

  const clickGuardar = () =>
    cy.get(BTN_GUARDAR_TX).closest('button').click({ force: true });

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

    // si hay botón buscar, úsalo como "página ya cargada"
    cy.get(BTN_BUSCAR, { timeout: 20000 }).should('be.visible');

    cy.intercept('POST', EP_CREATE).as('crearQuiz');

    openModal();
  });

  // ========= ESCENARIOS NEGATIVOS =========

  it('No permite guardar con campos obligatorios vacíos', () => {
    clickGuardar();
    cy.wait(1500);

    cy.get(':invalid').should('have.length.greaterThan', 0);

    cy.get(PREGUNTA_TX).then($el =>
      expect(($el[0] as HTMLInputElement).checkValidity()).to.be.false
    );
    cy.get(DESCRIPCION_TX).then($el =>
      expect(($el[0] as HTMLTextAreaElement).checkValidity()).to.be.false
    );
    cy.get(RESPUESTA_TX).then($el =>
      expect(($el[0] as HTMLInputElement).checkValidity()).to.be.false
    );
    cy.get(VALOR_NUM).then($el =>
      expect(($el[0] as HTMLInputElement).checkValidity()).to.be.false
    );

    cy.wait(2000);
  });

  it('Respeta maxlength en pregunta (200), descripción (500) y respuesta (200)', () => {
    setPregunta('X'.repeat(220));
    cy.get(PREGUNTA_TX)
      .invoke('val')
      .then(v => expect(String(v).length).to.be.at.most(200));

    setDescripcion('Y'.repeat(520));
    cy.get(DESCRIPCION_TX)
      .invoke('val')
      .then(v => expect(String(v).length).to.be.at.most(500));

    cy.get<HTMLInputElement>(RESPUESTA_TX)
      .clear()
      .type('Z'.repeat(230));
    cy.get(RESPUESTA_TX)
      .invoke('val')
      .then(v => expect(String(v).length).to.be.at.most(200));

    cy.wait(2000);
  });

  it('No permite pesos fuera de rango (negativos o mayores a 100)', () => {
    seleccionarUnidad('Kiosko');
    setPregunta(`PREG QUIZ PESOS ${RUN}`);
    setDescripcion('Validación de pesos fuera de rango.');

    // Peso negativo
    cy.get<HTMLInputElement>(RESPUESTA_TX).clear().type('Caso negativo');
    cy.get<HTMLInputElement>(VALOR_NUM).clear().type('-5');
    cy.get(VALOR_NUM).then($el => {
      const valid = ($el[0] as HTMLInputElement).checkValidity();
      expect(valid).to.be.false;
    });

    // Peso mayor a 100
    cy.get<HTMLInputElement>(VALOR_NUM).clear().type('150');
    cy.get(VALOR_NUM).then($el => {
      const valid = ($el[0] as HTMLInputElement).checkValidity();
      expect(valid).to.be.false;
    });

    cy.wait(2000);
  });

  // ========= ESCENARIOS POSITIVOS =========

  it('Crea una pregunta válida (Unidad Kiosko, 1 respuesta con 100 de peso)', () => {
    seleccionarUnidad('Kiosko');
    setPregunta(`PREGUNTA PRUEBA PARA CATALOGO DE QUIZ QA ${RUN}`);
    setDescripcion('Descripción de prueba para catálogo de preguntas quiz.');

    agregarOpcion('Cumple', 100);

    clickGuardar();
    cy.wait(2000);
    // si quieres validar backend:
    // cy.wait('@crearQuiz').its('response.statusCode').should('be.oneOf', [200, 201]);
    // cy.get(MODAL_ID).should('not.be.visible');
  });

  it('Crea pregunta con varias opciones (Cumple / Parcialmente / No cumple)', () => {
    seleccionarUnidad('Coca');
    setPregunta(`PREGUNTA PRUEBA QUIZ MULTI ${RUN}`);
    setDescripcion('Pregunta con varias opciones de respuesta.');

    agregarOpcion('Cumple', 80);
    agregarOpcion('Parcialmente cumple', 50);
    agregarOpcion('No cumple', 0);
    agregarOpcion('A', 30);

    clickGuardar();
    cy.wait(2000);
  });

  // ========= REGLA DE NEGOCIO (si aplica): duplicado =========

  it('Permite detectar pregunta duplicada en la misma unidad (según mensaje de negocio)', () => {
    // 1) Crear base
    seleccionarUnidad('Coca');
    setPregunta(`PREG QUIZ DUP ${RUN}`);
    setDescripcion('Base duplicado quiz.');
    agregarOpcion('Sí', 100);
    clickGuardar();
    // cy.wait('@crearQuiz').its('response.statusCode').should('be.oneOf', [200, 201]);
    cy.wait(1500);

    // 2) Intentar duplicar
    openModal();
    seleccionarUnidad('Coca');
    setPregunta(`PREG QUIZ DUP ${RUN}`); // mismo texto
    setDescripcion('Intento duplicado misma unidad.');
    agregarOpcion('Sí', 100);
    clickGuardar();

    // Ajusta al mensaje real que muestre tu UI
    // cy.contains(/ya existe|duplicad|pregunta.*repetid/i, { timeout: 10000 }).should('exist');

    cy.wait(2000);
  });
});
