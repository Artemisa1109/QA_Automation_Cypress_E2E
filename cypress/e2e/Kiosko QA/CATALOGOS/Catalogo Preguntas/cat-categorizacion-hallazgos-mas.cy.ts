/// <reference types="cypress" />
Cypress.on('uncaught:exception', () => false);

describe('Catálogo de Categorización de Hallazgos — Carga masiva válida', () => {
  // ========= Rutas & Endpoints =========
  const PAGE_URL  = '/CatalogoCategorizacionHallazgos' as const;
  const EP_CREATE = '**/CatalogoCategorizacionHallazgos/CreateCatalogoCategorizacionHallazgos' as const;

  // ========= IDs =========
  const MODAL_ID       = '#modalCategorizacionHallazgos' as const;
  const UNIDAD_S2      = '#select2-tipoUnidad-container' as const;

  const NOMBRE_TX      = '#nombreHallazgo' as const;
  const CODIGO_TX      = '#codigoHallazgo' as const;
  const DESCRIPCION_TX = '#descripcionHallazgo' as const;

  const BTN_GUARDAR_TX = '#textoGuardar' as const;
  const BTN_BUSCAR     = '#btnBuscar' as const; 
  // ========= Parámetros de la corrida =========
  const COUNT    = Number(Cypress.env('CAT_HALL_COUNT') || 60); // puedes cambiar vía env
  const RUN      = Date.now().toString().slice(-6);
  const PAUSE_MS = 120;

  // ========= Helpers =========

  /** Abre el modal usando el botón real "Nueva Categorización" */
const openModal = () => {
  // 1) Clic real al botón del modal
  cy.get('button[data-bs-target="#modalCategorizacionHallazgos"]')
    .scrollIntoView()
    .should('exist')          // que sí esté en el DOM
    .and('be.visible')        // que no esté oculto
    .click({ force: true });

  // 2) Revisar si el modal se abrió; si no, forzar con Bootstrap
  cy.get('body').then($body => {
    const $modal = $body.find(MODAL_ID);

    // si YA está visible, no hacemos nada
    if ($modal.length && $modal.is(':visible')) {
      return;
    }

    // 3) Fallback: usar bootstrap.Modal o forzar clases
    cy.window().then(win => {
      const el = win.document.querySelector(MODAL_ID) as any;
      if (!el) return;

      const BS = (win as any).bootstrap?.Modal;
      if (BS) {
        BS.getOrCreateInstance(el).show();
      } else {
        (el as HTMLElement).style.display = 'block';
        (el as HTMLElement).classList.add('show');
      }
    });
  });

  // 4) Verificar que ahora sí esté visible
  cy.get(MODAL_ID, { timeout: 10000 }).should('be.visible');
  cy.wait(200);
};


  /** Select2: Unidad de negocio (Kiosko / Coca) */
  const seleccionarUnidad = (texto: 'Kiosko' | 'Coca') => {
    cy.get(UNIDAD_S2)
      .scrollIntoView()
      .should('be.visible')
      .click({ force: true });

    cy.get('.select2-results__options', { timeout: 10000 })
      .should('be.visible');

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
    cy.get(BTN_GUARDAR_TX)
      .closest('button')
      .scrollIntoView()
      .should('be.visible')
      .click({ force: true });

  /** Crea UNA categorización válida con nombre/código únicos y número de caso */
  const crearCategorizacion = (n: number) => {
    const unidad = (n % 2 === 0 ? 'Coca' : 'Kiosko') as 'Coca' | 'Kiosko';
    const caso   = String(n).padStart(3, '0');

    const nombre = `CAT HALL QA${RUN} #${caso}`;
    // Código máx 10 chars → ej: CH + últimos 2 de RUN + últimos 3 del caso
    const codigo = `CHALL${RUN.slice(-2)}${caso.slice(-3)}`; // tipo CH34 058
    const desc   = `Categorización automática QA caso ${caso} (RUN ${RUN})`;

    openModal();
    seleccionarUnidad(unidad);
    setNombre(nombre);
    setCodigo(codigo);
    setDescripcion(desc);

    clickGuardar();

    // Si quieres validar backend, descomenta:
    // cy.wait('@crearHallazgo').its('response.statusCode').should('be.oneOf', [200, 201]);

    // Cerrar modal si se queda abierto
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
    cy.intercept('POST', EP_CREATE).as('crearHallazgo');
  });

  // ========= Test masivo =========
  it(`Crea ${COUNT} categorizaciones de hallazgos válidas (alternando unidad)`, () => {
    cy.visit(PAGE_URL);
    cy.url().should('include', PAGE_URL);

    // Si tu vista tiene botón buscar, úsalo para asegurar carga
    cy.get('body').then($b => {
      if ($b.find(BTN_BUSCAR).length) {
        cy.get(BTN_BUSCAR, { timeout: 20000 }).should('be.visible');
      }
    });

    cy.then(() => Cypress._.range(1, COUNT + 1)).each((n: number) => {
      crearCategorizacion(n);
    });
  });
});
