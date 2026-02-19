/// <reference types="cypress" />

Cypress.on('uncaught:exception', () => false);

describe('Catálogo de Normas — Carga masiva válida (con Select2)', () => {
  // ===== IDs de la pantalla =====
  const PAGE_URL        = '/CatalogoNormas' as const;
  const MODAL_ID        = '#modalNorma' as const;
  const NOMBRE_INPUT    = '#nombreNorma' as const;
  const TIPO_UNIDAD     = '#tipoUnidad' as const;  // select (Select2)
  const CODIGO_INPUT    = '#codigoNorma' as const;
  const DESCRIPCION_TXT = '#descripcionNorma' as const;
  const BTN_GUARDAR     = '#btnGuardar' as const;

  // ===== Endpoint =====
  const EP_CREATE = '**/CatalogoNormas/CreateCatalogoNorma' as const;

  // ===== Parametrización =====
  const COUNT   = Number(Cypress.env('NORMAS_COUNT') || 60);
  const RUN     = Date.now().toString().slice(-6);
  const PAUSE_MS = 150;

  // ===== Helpers =====
  const openModalById = () => {
    cy.window().then(win => {
      const el = win.document.querySelector(MODAL_ID) as any;
      const BS = (win as any).bootstrap?.Modal;
      if (BS && el) {
        const inst = BS.getOrCreateInstance(el);
        inst.show();
      } else {
        (el as HTMLElement).style.display = 'block';
        (el as HTMLElement).classList.add('show');
      }
    });
    cy.get(MODAL_ID).should('be.visible');
  };

  /** Selecciona unidad soportando Select2 (patrón: click → visible → scroll → click) */
  const selectUnidad = (texto: 'Kiosko' | 'Coca') => {
    cy.get(TIPO_UNIDAD).then($sel => {
      const $el = Cypress.$($sel[0]);
      const isNativeVisible = $el.is(':visible') && !$el.hasClass('select2-hidden-accessible');

      if (isNativeVisible) {
        // Select nativo
        cy.wrap($sel).select(texto, { force: true });
      } else {
        // Select2: abrir dropdown desde el "selection"
        cy.wrap($sel).parent().find('.select2-selection').click({ force: true });

        // Esperar lista visible y escoger la opción por texto exacto
        cy.get('.select2-results__options', { timeout: 10000 }).should('be.visible');
        cy.contains('.select2-results__option', new RegExp(`^${texto}$`, 'i'))
          .scrollIntoView()
          .click({ force: true });
      }
    });
  };

  const fillForm = (data: {
    nombre: string;
    unidad: 'Kiosko' | 'Coca';
    codigo: string;
    descripcion: string;
  }) => {
    cy.get<HTMLInputElement>(NOMBRE_INPUT).clear().type(data.nombre, { delay: 0 });
    selectUnidad(data.unidad);
    cy.get<HTMLInputElement>(CODIGO_INPUT).clear().type(data.codigo, { delay: 0 });
    cy.get<HTMLTextAreaElement>(DESCRIPCION_TXT).clear().type(data.descripcion, { delay: 0 });
  };

  const clickGuardar = () => cy.get(BTN_GUARDAR).click({ force: true });

  const crearNorma = (n: number) => {
    const unidad = (n % 2 === 0 ? 'Coca' : 'Kiosko') as 'Kiosko' | 'Coca';
    const nombre = `NORMA QA ${RUN}-${String(n).padStart(2, '0')}`;
    const codigo = `N${RUN}${String(n).padStart(3, '0')}`.slice(0, 10);
    const desc   = `Carga masiva RUN ${RUN} item #${n}`;

    openModalById();
    fillForm({ nombre, unidad, codigo, descripcion: desc });
    clickGuardar();

    cy.wait('@crearNorma').its('response.statusCode').should('be.oneOf', [200, 201]);

    // Si el modal no se cierra solo, ciérralo para el siguiente ciclo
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

  // ===== Setup =====
  before(() => {
    cy.session('login-kiosko', () => {
      cy.visit('/Login');
      cy.get<HTMLInputElement>('#correo').type('ana@test.com', { log: false });
      cy.get<HTMLInputElement>('#password').type('12345678', { log: false });
      cy.get('#botonLogin').click();
      cy.url().should('include', '/Dashboard');
    });
  });

  beforeEach(() => {
    cy.intercept('POST', EP_CREATE).as('crearNorma');
  });

  it(`Crear ${COUNT} normas válidas)`, () => {
    cy.visit(PAGE_URL);
    cy.url().should('include', PAGE_URL);

    // Verifica que el control base exista (aunque Select2 oculte el <select>)
    cy.get(TIPO_UNIDAD, { timeout: 20000 }).should('exist');

    // Ejecuta 1..COUNT
    cy.then(() => Cypress._.range(1, COUNT + 1)).each((n: number) => {
      crearNorma(n);
    });
  });
});
