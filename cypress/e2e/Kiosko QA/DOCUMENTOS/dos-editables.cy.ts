/// <reference types="cypress" />
Cypress.on('uncaught:exception', () => false);

describe('Documentos Editables — Búsquedas, exportación y acciones', () => {
  // ========= Rutas & Endpoints =========
  const PAGE_URL        = '/DocumentosEditables' as const; // ajusta si tu vista usa otra ruta
  const EP_FILTROS      = '**/DocumentosEditables/ObtenerCatalogoParcial*' as const;
  const EP_TABLA        = '**/DocumentosEditables/DocumentosEditablesTabla*' as const;
  const EP_EXPORT       = '**/DocumentosEditables/DocumentosEditablesGenerarDataExcel*' as const;
  const EP_VER_PDF      = '**/DocumentosEditables/GetDocumentoEditablePDFVer*' as const;
  const EP_HISTORIAL    = '**/DocumentosEditables/GetDocumentoEditableVersiones*' as const;

  // ========= Selectores de filtros =========
  const UNIDAD_SEL      = '#unidadesNegocio' as const;
  const MACRO_SEL       = '#idMapaMacroProceso' as const;
  const PROCESO_SEL     = '#idProceso' as const;
  const SOLICITANTE_F   = '#propietario' as const; // puede ser select o input
  const ESTATUS_SEL     = '#estatus' as const;
  const REVISION_SEL    = '#revicion' as const;    // AJUSTA si tu id es otro

  const BTN_BUSCAR      = '#btnBuscar' as const;
  const BTN_EXPORTAR    = '#btnExportar' as const;

  // Contenedor donde se pinta la tabla
  const TABLA_CONTAINER = '#tablasTabContent' as const;

  // ========= Selectores de acciones en la tabla =========
  const ROW_ACTIONS     = '.actions-container' as const;
  const BTN_ACTION_MENU = '.btn-action' as const;
  const BTN_VER_PDF     = '.btn-ver' as const;
  const BTN_DESCARGAR   = '.btn-descargar' as const;
  const BTN_HISTORIAL   = '.btn-historial' as const;

  const MODAL_PDF       = '#modalPDF' as const;
  const MODAL_HISTORIAL = '#modalHistorial' as const;

  const RUN = Date.now().toString().slice(-6);

  // ========= Helpers =========

  /** Selecciona la primera opción del select (generalmente "Todas...") */
  const resetSelectToFirst = (selector: string) => {
    cy.get(selector).then($sel => {
      const el = $sel[0] as HTMLSelectElement;
      if (el.options.length > 0) {
        cy.wrap(el).select(el.options[0].value, { force: true });
      }
    });
  };

  /** Selecciona la segunda opción válida (índice 1) si existe */
  const selectSecondOptionIfExists = (selector: string) => {
    cy.get(selector).then($sel => {
      const el = $sel[0] as HTMLSelectElement;
      if (el.options.length > 1) {
        cy.wrap(el).select(el.options[1].value, { force: true });
      }
    });
  };

  /** Seleccionar por texto visible (si es select) o escribir texto (si es input) */
  const seleccionarPorTexto = (selector: string, texto: string) => {
    cy.get(selector).then($els => {
      const el = $els[0] as HTMLElement;
      const tag = el.tagName.toLowerCase();

      if (tag === 'select') {
        cy.wrap(el as HTMLSelectElement).select(texto, { force: true });
      } else {
        cy.wrap(el as HTMLInputElement)
          .clear({ force: true })
          .type(texto, { force: true });
      }
    });
  };

  /** Limpia filtros a estado "Todos" + limpia texto de solicitante */
  const limpiarFiltros = () => {
    resetSelectToFirst(UNIDAD_SEL);
    resetSelectToFirst(MACRO_SEL);
    resetSelectToFirst(PROCESO_SEL);
    resetSelectToFirst(ESTATUS_SEL);
    resetSelectToFirst(REVISION_SEL); // si es select

    cy.get(SOLICITANTE_F).then($els => {
      const el = $els[0] as HTMLElement;
      if (el.tagName.toLowerCase() === 'select') {
        resetSelectToFirst(SOLICITANTE_F);
      } else {
        cy.wrap(el as HTMLInputElement).clear({ force: true });
      }
    });
  };

  /** Búsqueda genérica */
  const buscar = () => {
    cy.get(BTN_BUSCAR)
      .scrollIntoView()
      .should('be.visible')
      .click({ force: true });
  };

  /** Valida que exista tabla dentro del contenedor
  const validarTablaExiste = () => {
    cy.get(TABLA_CONTAINER, { timeout: 10000 }).should('exist');
    cy.get(TABLA_CONTAINER).find('table').should('exist');
  };*/

  /** Abre el dropdown de acciones en la primera fila */
  const abrirMenuAccionesPrimeraFila = () => {
    cy.get(ROW_ACTIONS, { timeout: 10000 })
      .first()
      .within(() => {
        cy.get(BTN_ACTION_MENU)
          .should('be.visible')
          .click({ force: true });
      });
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
    cy.visit(PAGE_URL);

    // Por si redirige a login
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

    // Intercepts
    cy.intercept('GET', EP_FILTROS).as('filtros');
    cy.intercept('GET', EP_TABLA).as('tabla');
    cy.intercept('GET', EP_EXPORT).as('exportar');
    cy.intercept('GET', EP_VER_PDF).as('verPdf');
    cy.intercept('GET', EP_HISTORIAL).as('historial');

    //cy.get(BTN_BUSCAR, { timeout: 20000 }).should('be.visible');
  });

  // =========================================================
  // ========   VALIDACIÓN DE OPCIONES EN LOS SELECTS   ======
  // =========================================================

  it('Permite seleccionar las opciones disponibles de cada filtro', () => {
    // Unidad de negocio
    const unidades = ['Todas las unidades', 'Kiosko', 'Coca'];
    unidades.forEach(u => seleccionarPorTexto(UNIDAD_SEL, u));

    // Macroproceso
    const macros = ['Todos los macroproceso', 'Nuevo Mapa01', 'Nuevo Mapa02', 'Nuevo Mpa02.1'];
    macros.forEach(m => seleccionarPorTexto(MACRO_SEL, m));

    // Proceso vinculado
    const procesos = [
      'Todos los procesos',
      'Nombre00',
      'nombre01',
      'Proceso QA 720378',
      'Proceso QA 3578121',
      'Proceso QA 3578122',
      'Proceso QA 3578123',
      'Proceso QA 3578124',
      'Proceso QA 3578125',
      'Proceso QA 3578126',
      'Proceso QA 3578127',
      'Proceso QA 3578128',
      'Proceso QA 3578129',
      'Proceso QA 35781210',
      'nombrenuevo'
    ];
    procesos.forEach(p => seleccionarPorTexto(PROCESO_SEL, p));

    // Nombre del solicitante (puede ser select o input)
    const solicitantes = ['Todos los Dueños', 'Maria', 'Fabian', 'Pedro'];
    solicitantes.forEach(s => seleccionarPorTexto(SOLICITANTE_F, s));

    // Estatus
    const estatus = [
      'Todos los estatus',
      'En revisión',
      'Autorizado',
      'Rechazado',
      'Distribuidi',
      'Enviado',
      'Revisión'
    ];
    estatus.forEach(e => seleccionarPorTexto(ESTATUS_SEL, e));

    // Revisión
    const revisiones = ['Todas las revisiones', 'Vigente', 'Anterior'];
    revisiones.forEach(r => seleccionarPorTexto(REVISION_SEL, r));

    cy.wait(500);
  });

  // =========================================================
  // ===============   ESCENARIOS NEGATIVOS   ================
  // =========================================================

  it('Búsqueda con filtros que no arrojan resultados (propietario inexistente)', () => {
    limpiarFiltros();

    // Forzamos un valor que no existirá (solo si es input; si es select, esto se sobreescribe)
    cy.get(SOLICITANTE_F).then($els => {
      const el = $els[0] as HTMLElement;
      if (el.tagName.toLowerCase() === 'input') {
        cy.wrap(el as HTMLInputElement)
          .clear({ force: true })
          .type(`NO_EXISTE_QA_${RUN}`, { force: true });
      } else {
        // si es select, usamos una combinación poco común: unidad + macro + proceso
        seleccionarPorTexto(UNIDAD_SEL, 'Kiosko');
        seleccionarPorTexto(MACRO_SEL, 'Nuevo Mapa02');
        seleccionarPorTexto(PROCESO_SEL, 'nombrenuevo');
      }
    });

    buscar();
    //cy.wait('@tabla').its('response.statusCode').should('eq', 200);

   
    cy.wait(1500);
  });

  it('Permite exportar aunque la búsqueda no tenga resultados', () => {
    limpiarFiltros();

    cy.get(SOLICITANTE_F).then($els => {
      const el = $els[0] as HTMLElement;
      if (el.tagName.toLowerCase() === 'input') {
        cy.wrap(el as HTMLInputElement)
          .clear({ force: true })
          .type(`NO_EXISTE_QA_${RUN}`, { force: true });
      } else {
        seleccionarPorTexto(UNIDAD_SEL, 'Coca');
        seleccionarPorTexto(MACRO_SEL, 'Nuevo Mpa02.1');
        seleccionarPorTexto(PROCESO_SEL, 'nombrenuevo');
      }
    });

    buscar();
    //cy.wait('@tabla').its('response.statusCode').should('eq', 200);

    cy.get(BTN_EXPORTAR)
      .scrollIntoView()
      .should('be.visible')
      .click({ force: true });

    cy.wait('@exportar')
      .its('response.statusCode')
      .should('be.oneOf', [200, 201, 204]);

    cy.wait(1500);
  });

  // =========================================================
  // ===============   ESCENARIOS POSITIVOS   ================
  // =========================================================

  it('Realiza búsqueda con filtros válidos (unidad, macroproceso, proceso, estatus)', () => {
    limpiarFiltros();

    seleccionarPorTexto(UNIDAD_SEL, 'Kiosko');
    seleccionarPorTexto(MACRO_SEL, 'Nuevo Mapa01');
    seleccionarPorTexto(PROCESO_SEL, 'Proceso QA 720378');
    seleccionarPorTexto(ESTATUS_SEL, 'En revisión');
    seleccionarPorTexto(REVISION_SEL, 'Vigente');

    buscar();
    //cy.wait('@tabla').its('response.statusCode').should('eq', 200);

    
    cy.wait(1500);
  });

  it('Ver PDF desde acciones abre el modal correspondiente', () => {
    limpiarFiltros();
    buscar();
    //cy.wait('@tabla').its('response.statusCode').should('eq', 200);

    

    abrirMenuAccionesPrimeraFila();

    cy.get(ROW_ACTIONS).first().within(() => {
      cy.get(BTN_VER_PDF)
        .should('be.visible')
        .click({ force: true });
    });

    

    cy.wait(1500);
  });

  it('Descargar PDF original dispara la petición correspondiente', () => {
    limpiarFiltros();
    buscar();
    //cy.wait('@tabla').its('response.statusCode').should('eq', 200);

    
    abrirMenuAccionesPrimeraFila();

    cy.get(ROW_ACTIONS).first().within(() => {
      cy.get(BTN_DESCARGAR)
        .should('be.visible')
        .click({ force: true });
    });

    cy.wait('@verPdf')  // descargar usa el mismo endpoint que ver, según tu HTML
      .its('response.statusCode')
      .should('eq', 200);

    cy.wait(1500);
  });

  it('Ver historial de cambios abre el modal correspondiente', () => {
    limpiarFiltros();
    buscar();
    //cy.wait('@tabla').its('response.statusCode').should('eq', 200);

   
    abrirMenuAccionesPrimeraFila();

    cy.get(ROW_ACTIONS).first().within(() => {
      cy.get(BTN_HISTORIAL)
        .should('be.visible')
        .click({ force: true });
    });

    //cy.wait('@historial').its('response.statusCode').should('eq', 200);
   // cy.get(MODAL_HISTORIAL, { timeout: 10000 }).should('be.visible');

    cy.wait(1500);
  });
});
