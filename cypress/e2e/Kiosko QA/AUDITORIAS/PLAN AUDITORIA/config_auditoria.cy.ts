/// <reference types="cypress" />
Cypress.on('uncaught:exception', () => false);

describe('Plan Auditoría — Configuración de Auditoría (engranaje)', () => {
  // ========= Rutas & Endpoints =========
  const PAGE_URL = '/PlanAuditoria' as const;

  const EP_PREGUNTAS_CFG = '**/PlanAuditoria/GetPreguntasConfiguracion*' as const;
  const EP_GUARDAR_CFG   = '**/PlanAuditoria/GuardarConfiguracionAuditoria*' as const;

  // ========= Calendario / Evento =========
  // FullCalendar normalmente renderiza eventos con clases .fc-event / .fc-event-main
  const FC_EVENT_MAIN = '.fc-event-main' as const;

  // Para ubicar el evento programado
  const EVENT_TITLE = 'Nombre001';
  const EVENT_CODE  = 'AUP-25-0006';

  // ========= UI Configuración =========
  const BTN_CONFIGURACION = '#btn-configuracion' as const;
  const MODAL_CFG         = '#modalConfigurarAuditoria' as const;

  const NORMATIVA_SEL     = '#normativaId' as const;
  const PREGUNTA_SEL      = '#preguntaId' as const;
  const BTN_AGREGAR       = '#btnAgregarPregunta' as const;

  const INPUT_PONDERACION = '.input-ponderacion' as const;

  const NOMBRE_CFG_TX     = '#inputNombreConfiguracion' as const;
  const BTN_CONFIRM_TX    = '#textoConfirmarGuardar' as const;

  const RUN = Date.now().toString().slice(-6);

  // ========= Helpers =========
  const login = () => {
    cy.session('login-kiosko', () => {
      cy.visit('/Login');
      cy.get<HTMLInputElement>('#correo').type('dsepulveda@ucol.mx', { log: false });
      cy.get<HTMLInputElement>('#password').type('12345678', { log: false });
      cy.get('#botonLogin').click();
      cy.url().should('include', '/Dashboard');
    });
  };

  const openConfiguracionDesdeEvento = () => {
    // 1) Click en el evento programado (por título + folio/código)
    cy.contains(FC_EVENT_MAIN, EVENT_TITLE, { timeout: 20000 })
      .should('be.visible')
      .closest(FC_EVENT_MAIN)
      .within(() => {
        cy.contains(EVENT_CODE).should('exist');
      });

    // Click al evento (puede estar anidado, así que clic al contenedor visible)
    cy.contains(FC_EVENT_MAIN, EVENT_TITLE)
      .first()
      .click({ force: true });

    // 2) Ya debe poder verse el botón de configuración (engranaje) del menú del evento
    cy.get(BTN_CONFIGURACION, { timeout: 20000 })
      .should('be.visible')
      .click({ force: true });

    // 3) Modal visible
    cy.get(MODAL_CFG, { timeout: 20000 }).should('be.visible');
  };

  const selectFirstValid = (selector: string) => {
    cy.get<HTMLSelectElement>(selector).should('exist').then($sel => {
      const el = $sel[0];
      const opts = Array.from(el.options);
      const firstValid = opts.find(o => o.value && o.value.trim() !== '');
      if (!firstValid) throw new Error(`No hay opción válida en ${selector}`);
      cy.wrap(el).select(firstValid.value, { force: true });
      cy.wrap(el).find('option:selected').should('have.value', firstValid.value);
    });
  };

  const setPreguntaByIndex = (index: number) => {
    cy.get<HTMLSelectElement>(PREGUNTA_SEL).then($sel => {
      const el = $sel[0];
      const opts = Array.from(el.options).filter(o => o.value && o.value.trim() !== '');
      if (opts.length === 0) throw new Error('No hay preguntas disponibles');
      const pick = opts[Math.min(index, opts.length - 1)];
      cy.wrap(el).select(pick.value, { force: true });
      cy.wrap(el).find('option:selected').should('have.value', pick.value);
    });
  };

  const agregarPregunta = () => {
    cy.get(BTN_AGREGAR, { timeout: 10000 })
      .should('not.be.disabled')
      .click({ force: true });

    cy.get(INPUT_PONDERACION, { timeout: 10000 }).should('have.length.greaterThan', 0);
  };

  const setPonderacionRow = (rowIndex: number, value: number) => {
    cy.get<HTMLInputElement>(INPUT_PONDERACION)
      .eq(rowIndex)
      .scrollIntoView()
      .clear({ force: true })
      .type(String(value), { force: true })
      .blur()
      .should('have.value', String(value));
  };

  const guardarConfiguracion = (nombre: string) => {
    cy.get<HTMLInputElement>(NOMBRE_CFG_TX)
      .scrollIntoView()
      .clear({ force: true })
      .type(nombre, { force: true });

    cy.get(BTN_CONFIRM_TX)
      .closest('button')
      .should('be.visible')
      .click({ force: true });
  };

  // ========= Setup =========
  before(() => {
    login();
  });

  beforeEach(() => {
    cy.intercept('GET', EP_PREGUNTAS_CFG).as('preguntasCfg');
    cy.intercept('POST', EP_GUARDAR_CFG).as('guardarCfg');

    cy.visit(PAGE_URL);
    cy.url().should('include', PAGE_URL);
  });

  // =========================================================
  // ======================= NEGATIVOS =======================
  // =========================================================

  it('No permite guardar si la ponderación total NO suma 100', () => {
    openConfiguracionDesdeEvento();

    // Selecciona normativa -> carga preguntas
    selectFirstValid(NORMATIVA_SEL);
    cy.wait('@preguntasCfg').its('response.statusCode').should('eq', 200);

    setPreguntaByIndex(0);
    agregarPregunta();

    // Ponderación incorrecta
    setPonderacionRow(0, 90);

    guardarConfiguracion(`CFG QA INVALID ${RUN}`);

    // Puede o no disparar request según tu validación front/back.
    // Validación mínima: el modal sigue abierto.
    cy.wait(800);
    cy.get(MODAL_CFG).should('be.visible');
    cy.wait(1200);
  });

  // =========================================================
  // ======================= POSITIVOS =======================
  // =========================================================

  it('Guarda configuración con 1 pregunta y ponderación 100', () => {
    openConfiguracionDesdeEvento();

    selectFirstValid(NORMATIVA_SEL);
    cy.wait('@preguntasCfg').its('response.statusCode').should('eq', 200);

    setPreguntaByIndex(0);
    agregarPregunta();

    // Confirmar default 100 (o setearlo)
    cy.get(INPUT_PONDERACION).first().then($i => {
      const val = ($i[0] as HTMLInputElement).value;
      if (val !== '100') setPonderacionRow(0, 100);
    });

    guardarConfiguracion(`CFG QA OK ${RUN}`);

    cy.wait('@guardarCfg', { timeout: 20000 })
      .its('response.statusCode')
      .should('eq', 200);

    cy.wait(1200);
  });

  it.only('Guarda configuración con 2 preguntas sumando 100 (60/40)', () => {
    openConfiguracionDesdeEvento();

    selectFirstValid(NORMATIVA_SEL);
    cy.wait('@preguntasCfg').its('response.statusCode').should('eq', 200);

    // 1ra
    setPreguntaByIndex(0);
    agregarPregunta();

    // 2da (si existe)
    setPreguntaByIndex(1);
    agregarPregunta();

    setPonderacionRow(0, 60);
    setPonderacionRow(1, 40);

    guardarConfiguracion(`CFG QA 2P ${RUN}`);

    cy.wait('@guardarCfg', { timeout: 20000 })
      .its('response.statusCode')
      .should('eq', 200);

    cy.wait(1200);
  });
});
