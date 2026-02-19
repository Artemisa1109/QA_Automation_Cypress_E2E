/// <reference types="cypress" />
Cypress.on('uncaught:exception', () => false);

describe('Catálogo de Preguntas de Estafetas — Carga masiva válida', () => {
  // ========= Rutas & Endpoints =========
  const PAGE_URL  = '/CatalogoPreguntasEstafetas' as const;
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
  const BTN_ADD_FILA   = '#btnAgregarFila' as const; // si en tu modal tiene otro id, cámbialo aquí

  // ========= Parámetros de la corrida =========
  const COUNT    = Number(Cypress.env('PREG_ESTAF_COUNT') || 60);
  const RUN      = Date.now().toString().slice(-6);
  const PAUSE_MS = 120;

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
    cy.wait(300); // pequeño respiro para que Select2 termine de inicializar
  };

  /** MISMO patrón que en tu spec que funciona */
  const seleccionarUnidad = (texto: 'Kiosko' | 'Coca') => {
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

  const clickGuardar = () => cy.get(BTN_GUARDAR).click({ force: true });

  /** Agrega UNA opción usando el botón + (si existe) */
  const agregarOpcion = (resp: string, valor: number) => {
    cy.get<HTMLInputElement>(RESPUESTA_TX).clear().type(resp, { delay: 0 });
    cy.get<HTMLInputElement>(VALOR_NUM).clear().type(String(valor), { delay: 0 });

    cy.get('body').then($b => {
      if ($b.find(BTN_ADD_FILA).length) {
        cy.get(BTN_ADD_FILA).click({ force: true });
      }
    });
  };

  /** Crea UNA pregunta válida, con 3 respuestas y número de caso */
  const crearPregunta = (n: number) => {
    const unidad = (n % 2 === 0 ? 'Coca' : 'Kiosko') as 'Coca' | 'Kiosko';
    const caso   = String(n).padStart(3, '0');

    const pregunta = `Pregunta estafeta prueba de QA RUN${RUN} #${caso}`;
    const desc     = `Descripción automática prueba de QA – caso ${caso} (RUN ${RUN})`;

    openModal();
    seleccionarUnidad(unidad);
    setPregunta(pregunta);
    setDescripcion(desc);

    // 3 opciones como pediste
    agregarOpcion('Cumple', 100);
    agregarOpcion('Parcialmente cumple', 50);
    agregarOpcion('No cumple', 0);

    clickGuardar();

    // si quieres validar back:
    // cy.wait('@crear').its('response.statusCode').should('be.oneOf', [200, 201]);

    // cerrar modal si siguiera abierto
    cy.get('body').then($b => {
      if ($b.find(MODAL_ID).is(':visible')) {
        cy.window().then(win => {
          const el = win.document.querySelector(MODAL_ID) as any;
          const BS = (win as any).bootstrap?.Modal;
          if (BS && el) BS.getOrCreateInstance(el).hide();
          else (el as HTMLElement).classList.remove('show');
        });
      }
    });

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
    cy.intercept('POST', EP_CREATE).as('crear');
  });

  // ========= Test de carga masiva =========
  it(`Crea ${COUNT} preguntas de estafetas válidas (alternando unidad y con 3 opciones)`, () => {
    cy.visit(PAGE_URL);
    cy.url().should('include', PAGE_URL);

    cy.get(BTN_BUSCAR, { timeout: 20000 }).should('be.visible');

    cy.then(() => Cypress._.range(1, COUNT + 1)).each((n: number) => {
      crearPregunta(n);
    });
  });
});
