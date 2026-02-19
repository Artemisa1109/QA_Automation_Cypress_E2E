/// <reference types="cypress" />
Cypress.on('uncaught:exception', () => false);

describe('Catálogo de Preguntas Quiz — Carga masiva válida', () => {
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

  const BTN_BUSCAR     = '#btnBuscar' as const;
  const BTN_ADD_FILA   = '#btnAgregarFila' as const;
  const BTN_GUARDAR_TX = '#textoGuardar' as const;

  // ========= Parámetros de corrida =========
  const COUNT    = Number(Cypress.env('QUIZ_MASIVO_COUNT') || 60);
  const RUN      = Date.now().toString().slice(-6);
  const PAUSE_MS = 150;

  // ========= Helpers =========

  /** Abrir modal usando Bootstrap (evita problemas de display:none) */
  const openModal = () => {
    cy.window().then(win => {
      const el = win.document.querySelector(MODAL_ID) as any;
      if (!el) return;

      const BS = (win as any).bootstrap?.Modal;
      if (BS) {
        BS.getOrCreateInstance(el).show();
      } else {
        el.style.display = 'block';
        el.classList.add('show');
      }
    });

    cy.get(MODAL_ID, { timeout: 10000 }).should('be.visible');
  };

  /** Cerrar modal de forma segura entre iteraciones */
  const closeModal = () => {
    cy.window().then(win => {
      const el = win.document.querySelector(MODAL_ID) as any;
      if (!el) return;

      const BS = (win as any).bootstrap?.Modal;
      if (BS) {
        BS.getOrCreateInstance(el).hide();
      } else {
        el.classList.remove('show');
        el.style.display = 'none';
      }
    });

    cy.get(MODAL_ID, { timeout: 10000 }).should('not.be.visible');
  };

  /** Select2: Unidad de negocio */
  const seleccionarUnidad = (texto: 'Kiosko' | 'Coca') => {
    cy.get(UNIDAD_S2)
      .should('be.visible')
      .click({ force: true });

    cy.get('.select2-results__options', { timeout: 10000 })
      .should('be.visible');

    cy.contains('.select2-results__option', new RegExp(`^${texto}$`, 'i'))
      .scrollIntoView()
      .click({ force: true });

    cy.get(UNIDAD_S2).should('contain', texto);
  };

  const setPregunta = (t: string) =>
    cy.get<HTMLInputElement>(PREGUNTA_TX)
      .should('be.visible')
      .click({ force: true })
      .clear({ force: true })
      .type(t, { delay: 0, force: true });

  const setDescripcion = (t: string) =>
    cy.get<HTMLTextAreaElement>(DESCRIPCION_TX)
      .should('be.visible')
      .click({ force: true })
      .clear({ force: true })
      .type(t, { delay: 0, force: true });

  /** Agregar UNA opción de respuesta (usa el botón +, que inicia disabled) */
  const agregarOpcion = (resp: string, valor: number) => {
    cy.get<HTMLInputElement>(RESPUESTA_TX)
      .should('be.visible')
      .click({ force: true })
      .clear({ force: true })
      .type(resp, { delay: 0, force: true });

    cy.get<HTMLInputElement>(VALOR_NUM)
      .should('be.visible')
      .click({ force: true })
      .clear({ force: true })
      .type(String(valor), { delay: 0, force: true });

    cy.get(BTN_ADD_FILA)
      .scrollIntoView()
      .should('not.be.disabled')
      .click({ force: true });

    cy.contains('td,div', resp).should('exist');
  };

  const clickGuardar = () =>
    cy.get(BTN_GUARDAR_TX)
      .closest('button')
      .scrollIntoView()
      .should('be.visible')
      .click({ force: true });

  /** Crea UNA pregunta válida con número de caso */
  const crearPregunta = (n: number) => {
    const unidad = (n % 2 === 0 ? 'Coca' : 'Kiosko') as 'Coca' | 'Kiosko';
    const num    = String(n).padStart(2, '0');

    const pregunta = `PREG QUIZ MASIVO ${RUN}-${num}`;
    const desc     = `Descripción QA masiva registro #${num} (RUN ${RUN})`;

    // Abrir modal
    openModal();

    // Llenar datos
    seleccionarUnidad(unidad);
    setPregunta(pregunta);
    setDescripcion(desc);

    // Opciones válidas
    agregarOpcion('Cumple', 100);
    agregarOpcion('Parcialmente cumple', 50);
    agregarOpcion('No cumple', 0);

    // Guardar
    clickGuardar();

    // (opcional) validación back
    // cy.wait('@crearQuiz').its('response.statusCode').should('be.oneOf', [200, 201]);

    // Cerrar modal para la siguiente iteración
    closeModal();

    cy.wait(PAUSE_MS);
  };

  // ========= Setup =========

  before(() => {
    cy.session('login-kiosko', () => {
      cy.visit('/Login');
      cy.get<HTMLInputElement>('#correo').type('arte@tester.com', { log: false });
      cy.get<HTMLInputElement>('#password').type('12345678', { log: false });
      cy.get('#botonLogin').click();
      cy.url().should('include', '/Dashboard');
    });
  });

  beforeEach(() => {
    cy.intercept('POST', EP_CREATE).as('crearQuiz');
  });

  // ========= Test masivo =========

  it(`Crea ${COUNT} preguntas quiz válidas`, () => {
    cy.visit(PAGE_URL);

    // Por si el backend redirige a /Login otra vez
    cy.location('pathname').then(path => {
      if (path.toLowerCase().includes('/login')) {
        cy.visit('/Login');
        cy.get<HTMLInputElement>('#correo').type('arte@tester.com', { log: false });
        cy.get<HTMLInputElement>('#password').type('12345678', { log: false });
        cy.get('#botonLogin').click();
        cy.visit(PAGE_URL);
      }
    });

    cy.url().should('include', PAGE_URL);

    cy.get(BTN_BUSCAR, { timeout: 20000 }).should('be.visible');

    cy.then(() => Cypress._.range(1, COUNT + 1)).each((n: number) => {
      crearPregunta(n);
    });
  });
});
