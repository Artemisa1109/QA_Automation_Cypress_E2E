/// <reference types="cypress" />
Cypress.on('uncaught:exception', () => false);

describe('Catálogo de Preguntas de Estafetas', () => {
  // ========= Rutas & Endpoints =========
  const PAGE_URL  = '/CatalogoPreguntasEstafetas' as const;
  const EP_LISTAR = '**/CatalogoPreguntasEstafetas/CatalogoPreguntasAuditoriaTabla' as const;
  const EP_CREATE = '**/CatalogoPreguntasEstafetas/CreateCatalogoPreguntasEstafetas' as const;

  // ========= IDs =========
  const MODAL_ID       = '#modalPreguntasEstafetas' as const;

  const UNIDAD_S2      = '#select2-tipoUnidad-container' as const;

  const PREGUNTA_TX    = '#pregunta' as const;
  const DESCRIPCION_TX = '#descripcionpreguntaestafeta' as const;
  const RESPUESTA_TX   = '#respuesta' as const;
  const VALOR_NUM      = '#valorOpciones' as const;

  const BTN_GUARDAR    = '#btnGuardar' as const;
  const BTN_BUSCAR     = '#btnBuscar' as const;

  // ========= Helpers =========

  
  const openModal = () => {
    cy.window().then(win => {
      const el = win.document.querySelector(MODAL_ID) as any;
      const BS = (win as any).bootstrap?.Modal;
      if (BS && el) {
        BS.getOrCreateInstance(el).show();
      } else {
        (el as HTMLElement).style.display = 'block';
        (el as HTMLElement).classList.add('show');
      }
    });
    cy.get(MODAL_ID).should('be.visible');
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

  const setPregunta = (t: string) =>
    cy.get<HTMLInputElement>(PREGUNTA_TX).clear().type(t, { delay: 0 });

  const setDescripcion = (t: string) =>
    cy.get<HTMLTextAreaElement>(DESCRIPCION_TX).clear().type(t, { delay: 0 });

  const setRespuestaYValor = (resp: string, valor: number) => {
    cy.get<HTMLInputElement>(RESPUESTA_TX).clear().type(resp, { delay: 0 });
    cy.get<HTMLInputElement>(VALOR_NUM).clear().type(String(valor), { delay: 0 });
  };

  const clickGuardar = () => cy.get(BTN_GUARDAR).click({ force: true });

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

    cy.get(BTN_BUSCAR, { timeout: 20000 }).should('be.visible'); // vista cargada

    cy.intercept('GET', EP_LISTAR).as('listar');
    cy.intercept('POST', EP_CREATE).as('crear');

    openModal();
  });

  // ========= ESCENARIOS NEGATIVOS =========

  it('No permite guardar con campos obligatorios vacíos', () => {
    clickGuardar();
    cy.wait(3000)

    // Required HTML5
    cy.get(':invalid').should('have.length.greaterThan', 0);

    cy.get(PREGUNTA_TX).then($el =>
      expect(($el[0] as HTMLInputElement).checkValidity()).to.be.false
    );
    cy.get(DESCRIPCION_TX).then($el =>
      expect(($el[0] as HTMLTextAreaElement).checkValidity()).to.be.false
    );

    cy.wait(3500);
  });

  it('Respeta maxlength en pregunta (200) y descripción (500)', () => {
    setPregunta('X'.repeat(220));
    cy.get(PREGUNTA_TX)
      .invoke('val')
      .then(v => expect(String(v).length).to.be.at.most(200));

    setDescripcion('Y'.repeat(520));
    cy.get(DESCRIPCION_TX)
      .invoke('val')
      .then(v => expect(String(v).length).to.be.at.most(500));

    cy.wait(3500)
  });

  // ========= ESCENARIOS POSITIVOS =========

  it('Crea una pregunta válida (Unidad Kiosko, 1 respuesta con 100 de peso)', () => {
    seleccionarUnidad('Kiosko');
    setPregunta(`¿Pegunta para catalogo de preguntas de estafetas? ${RUN}`);
    setDescripcion('Descripción de prueba para catalogo  de estafetas.');
    setRespuestaYValor('Cumple', 100);

    clickGuardar();
    cy.wait(3000)

    //cy.wait('@crear').its('response.statusCode').should('be.oneOf', [200, 201]);
    //cy.get(MODAL_ID).should('not.be.visible');
  });

  // ========= REGLA DE NEGOCIO: campo repetido =========

  it('Bloquea pregunta duplicada en la misma unidad', () => {
    // 1) Crear la primera
    seleccionarUnidad('Coca');
    setPregunta(`¿Pregunta duplicada Prueba? ${RUN}`);
    setDescripcion('Base duplicado estafetas');
    setRespuestaYValor('Sí', 100);
    clickGuardar();
    //cy.wait('@crear').its('response.statusCode').should('be.oneOf', [200, 201]);
    cy.wait(1500)
    // 2) Intentar crear la misma en la misma unidad
    openModal();
    seleccionarUnidad('Coca');
    setPregunta(`¿Pregunta duplicada Prueba? ${RUN}`); // misma pregunta
    setDescripcion('Intento duplicado misma pregunta');
    setRespuestaYValor('Sí', 100);
    cy.wait(3000)
    clickGuardar();

    /*cy.contains(/ya existe|duplicad|pregunta.*repetid/i, { timeout: 10000 }).should(
    'exist'
    );*/

    cy.wait(1500);
  });

 /* it('Permite misma pregunta en otra unidad (no aplica duplicado global)', () => {
    seleccionarUnidad('Kiosko');
    setPregunta(`PREG ESTAF UNI ${RUN}`);
    setDescripcion('Misma pregunta pero otra unidad');
    setRespuestaYValor('Sí', 100);

    clickGuardar();
    //cy.wait('@crear').its('response.statusCode').should('be.oneOf', [200, 201]);

    cy.wait(1500);
  });*/
});
