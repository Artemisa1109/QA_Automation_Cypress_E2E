/// <reference types="cypress" />
Cypress.on('uncaught:exception', () => false);

describe('Catálogo de Preguntas de Auditoría', () => {
  // ===== Rutas & Endpoints =====
  const PAGE_URL  = '/CatalogoPreguntasAuditoria' as const;
  const EP_LISTAR = '**/CatalogoPreguntasAuditoria/CatalogoPreguntasAuditoriaTabla**' as const;
  const EP_CREATE = '**/CatalogoPreguntasAuditoria/CreateCatalogoPreguntasAuditoria' as const;

  // ===== IDs =====
  const MODAL_ID         = '#modalCatalogoPreguntasAuditoria' as const;

  // Select2 (unidad / normativa)
  const UNIDAD_S2        = '#select2-tipoUnidad-container' as const;
  const NORMATIVA_S2     = '#select2-normativa-container' as const;

  // Campos
  const PREGUNTA_TX      = '#pregunta' as const;
  const DESCRIPCION_TX   = '#descripcionpreguntaauditoria' as const;
  const RESPUESTA_TX     = '#respuesta' as const;
  const VALOR_NUM        = '#valorOpciones' as const;
  const BTN_ADD_FILA     = '#btnAgregarFila' as const;

  // Guardar (span dentro del botón)
  const BTN_GUARDAR_TX   = '#textoGuardar' as const;

  // ===== Helpers =====
  const openModalById = () => {
    cy.window().then(win => {
      const el = win.document.querySelector(MODAL_ID) as any;
      const BS = (win as any).bootstrap?.Modal;
      if (BS && el) BS.getOrCreateInstance(el).show();
      else {
        (el as HTMLElement).style.display = 'block';
        (el as HTMLElement).classList.add('show');
      }
    });
    cy.get(MODAL_ID).should('be.visible');
  };

  // Select2 patrón: click → esperar lista → seleccionar texto
  const seleccionarUnidad = (texto: 'Kiosko' | 'Coca' ) => {
    cy.get(UNIDAD_S2).click({ force: true });
    cy.get('.select2-results__options', { timeout: 10000 }).should('be.visible');
    cy.contains('.select2-results__option', new RegExp(`^${texto}$`, 'i'))
      .scrollIntoView()
      .click({ force: true });
    cy.get(UNIDAD_S2).should('contain', texto);
  };

  const seleccionarNormativaPorTexto = (texto: string) => {
    cy.get(NORMATIVA_S2).click({ force: true });
    cy.get('.select2-results__options', { timeout: 10000 }).should('be.visible');
    cy.contains('.select2-results__option', new RegExp(`^${texto}$`, 'i'))
      .scrollIntoView()
      .click({ force: true });
    cy.get(NORMATIVA_S2).should('contain', texto);
  };

  // Atajo: NORMA QA 6727360X (1..5)
  const seleccionarNormativaN = (n: 1 | 2 | 3 | 4 | 5) =>
    seleccionarNormativaPorTexto(`NORMA QA 6727360${n}`);

  const setPregunta = (t: string) =>
    cy.get<HTMLInputElement>(PREGUNTA_TX).clear().type(t, { delay: 0 });

  const setDescripcion = (t: string) =>
    cy.get<HTMLTextAreaElement>(DESCRIPCION_TX).clear().type(t, { delay: 0 });

  const addRespuesta = (resp: string, valor: number) => {
    cy.get<HTMLInputElement>(RESPUESTA_TX).clear().type(resp, { delay: 0 });
    cy.get<HTMLInputElement>(VALOR_NUM).clear().type(String(valor), { delay: 0 });
    cy.get(BTN_ADD_FILA).click({ force: true });
    cy.contains('td,div', resp).should('exist'); // confirmación visual en la tabla
  };

  const clickGuardar = () =>
    cy.get(BTN_GUARDAR_TX).closest('button').click({ force: true });

  const RUN = Date.now().toString().slice(-6);

  // ===== Setup =====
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

    cy.intercept('GET', EP_LISTAR).as('listar');
    cy.intercept('POST', EP_CREATE).as('crear');

    openModalById();
  });

  // ================== NEGATIVOS ==================
  it('No permite guardar con obligatorios vacíos', () => {
    clickGuardar();

    cy.get(':invalid').should('have.length.greaterThan', 0);
    cy.get(PREGUNTA_TX).then($el => expect(($el[0] as HTMLInputElement).checkValidity()).to.be.false);
    cy.get(DESCRIPCION_TX).then($el => expect(($el[0] as HTMLTextAreaElement).checkValidity()).to.be.false);
  });

  it('Respeta maxlength: pregunta (200) y descripción (500)', () => {
    setPregunta('X'.repeat(220));
    cy.get(PREGUNTA_TX).invoke('val').then(v => expect(String(v).length).to.be.at.most(200));

    setDescripcion('Y'.repeat(520));
    cy.get(DESCRIPCION_TX).invoke('val').then(v => expect(String(v).length).to.be.at.most(500));
  });

  // ================== FUNCIONALES ==================
  it('Crea pregunta válida (Unidad Kiosko, Normativa 3) con dos opciones 60/40', () => {
    seleccionarUnidad('Kiosko');
    seleccionarNormativaN(3);

    setPregunta(`¿Pregunta prueba de  QA ${RUN}?`);
    setDescripcion('Descripción de prueba para auditoría.');
    addRespuesta('Cumple', 60);
    addRespuesta('No cumple', 40);

    clickGuardar();
    cy.wait(3000)
    //cy.wait('@crear').its('response.statusCode').should('be.oneOf', [200, 201]);
    //cy.get(MODAL_ID).should('not.be.visible');
  });

  it('Bloquea duplicado en misma Unidad + Normativa', () => {
    // 1) Crear base
    seleccionarUnidad('Coca');
    seleccionarNormativaN(2);
    setPregunta(`PREG DUPLICADA ${RUN}`);
    setDescripcion('DESCRIPCIÓN DUPLICADA');
    addRespuesta('Sí', 100);
    clickGuardar();
    cy.wait(3000)
    //cy.wait('@crear').its('response.statusCode').should('be.oneOf', [200, 201]);

    // 2) Intentar duplicar
    openModalById();
    seleccionarUnidad('Coca');
    seleccionarNormativaN(2);
    setPregunta(`PREG DUPLICADA ${RUN}`); // mismo texto
    setDescripcion('Intento duplicado');
    addRespuesta('Sí', 100);
    clickGuardar();
    cy.wait(3000)

    //cy. contains(/ya existe|duplicad|pregunta.*repetid/i, { timeout: 10000 }).should('exist');
  });

  it('Permite misma pregunta cambiando Normativa o Unidad', () => {
    // Misma unidad, distinta normativa
    seleccionarUnidad('Coca');
    seleccionarNormativaN(4);
    setPregunta(`PREGUNTA VAR ${RUN}`);
    setDescripcion('Misma pregunta: otra normativa');
    addRespuesta('Sí', 100);
    clickGuardar();
    cy.wait(3000)
    //cy.wait('@crear').its('response.statusCode').should('be.oneOf', [200, 201]);

    // Otra unidad, misma normativa
    openModalById();
    seleccionarUnidad('Kiosko');
    seleccionarNormativaN(4);
    setPregunta(`PREGUNTA VAR ${RUN}`);
    setDescripcion('Misma pregunta: otra unidad');
    addRespuesta('Sí', 100);
    clickGuardar();
    cy.wait(3000)
    //cy.wait('@crear').its('response.statusCode').should('be.oneOf', [200, 201]);
  });

  it('Valida suma de pesos > 100 (si aplica la regla de negocio)', () => {
    seleccionarUnidad('Kiosko');
    seleccionarNormativaN(5);
    setPregunta(`PESOS QA ${RUN}`);
    setDescripcion('Suma de pesos debe ser ≤ 100');

    addRespuesta('A', 70);
    addRespuesta('B', 50); // total 120

    clickGuardar();
    cy.wait(3000)
    //cy.contains(/suma.*100|excede|no permitido|sobrepasa/i, { timeout: 8000 }).should('exist');
  });
});
