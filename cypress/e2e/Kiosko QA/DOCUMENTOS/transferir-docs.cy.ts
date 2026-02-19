/// <reference types="cypress" />

describe('Transferir Documentos — flujo robusto', () => {
  // ===== Selectores base =====
  const PAGE_URL             = '/CreacionTransferirDocumentos';
  const PAGE_TITLE           = /Transferir Documentos/i;

  // Select2 renderizado (contenedores y búsqueda)
  const SEL_ORIGEN           = '#select2-empleadoOrigen-container' as const;
  const SEL_DESTINO          = '#select2-empleadoDestino-container' as const;
  const SEL2_SEARCH_INPUT    = '.select2-search__field' as const;
  const SEL2_OPTION          = '.select2-results__option' as const;

  // Tabs/categorías
  const TAB_DOCUMENTOS       = '.texto-categoria:contains("Documentos")' as const;

  // Filtros (menú lateral)
  const BTN_FILTROS          = '#filtrarBtn' as const;
  // ✅ AJUSTA ESTOS DOS IDS DE FILTROS:
  const FILTER_ID_1          = '#filterCheck-doc-Nombres001' as const;
  const FILTER_ID_2          = '#filterCheck-doc-Nombres002' as const;
  const BTN_APLICAR_FILTROS  = '#aplicarFiltrosBtn' as const;

  // Lista de documentos (panel izquierdo)
  const CHK_DOC_PATTERN      = 'input[id^="doc-check-"].form-check-input';

  // Botón para pasar a la derecha (+Transferir del centro)
  // En tu UI es un <span id="textoTransferir"> dentro del botón
  const BTN_ADD_TO_RIGHT     = () => cy.get('#textoTransferir').closest('button');

  // Botón final grande "Transferir"
  const BTN_TRANSFER_FINAL   = '#transferirBtn' as const;

  // Opcional: intercepta la carga de documentos después de aplicar filtros
  // ✅ Ajusta si tienes endpoint claro; si no, elimina intercept/wait
  const EP_LIST              = '**/Documentos*'; // <-- PON aquí tu patrón real si lo conoces
  const EP_TRANSFER          = '**/CreacionTransferirDocumentos*';

  // ✅ AJUSTA ESTA LISTA: IDs de documentos concretos (opcional)
  const DOC_IDS: string[] = [
    '67b91bca-d8ec-4e48-af86-0a00f3fb2ec6',
    '3cf2ca37-32c1-4465-85ab-1992d656a9e5',
    '1817fe63-9b1c-45cf-ac2e-0504ab006100',
  ];

  // ===== Helpers =====
  const loginIfNeeded = () => {
    cy.session('login-kiosko', () => {
      cy.visit('/Login');
      cy.get<HTMLInputElement>('#correo').type('arte@tester.com');
      cy.get<HTMLInputElement>('#password').type('12345678');
      cy.get('#botonLogin').click();
      cy.url().should('include', '/Dashboard');
    });
  };

  const goToPage = () => {
    cy.visit(PAGE_URL);
    cy.contains('h1,h2,header,main', PAGE_TITLE, { timeout: 20000 }).should('be.visible');
    cy.intercept('POST', EP_TRANSFER).as('transferir');
    // Opcional: intercept de lista
    cy.intercept('GET', EP_LIST).as('listar'); // borra esto si no tienes endpoint
  };

  const selectInSelect2 = (container: string, texto: string) => {
    cy.get(container).click();
    cy.get(SEL2_SEARCH_INPUT).clear().type(texto, { delay: 0 });
    cy.contains(SEL2_OPTION, texto, { matchCase: false })
      .should('be.visible')
      .click({ force: true });
  };

  const abrirAplicarFiltros = () => {
    cy.get(BTN_FILTROS).click({ force: true });
    // Marca filtros concretos
    cy.get(FILTER_ID_1).check({ force: true });
    cy.get(FILTER_ID_2).check({ force: true });
    cy.get(BTN_APLICAR_FILTROS).click({ force: true });

    // Espera la nueva lista: usa wait si tienes intercept, si no, espera al patrón

  };

  const seleccionarDocumentos = () => {
    if (DOC_IDS.length > 0) {
      // Marca por IDs concretos
      DOC_IDS.forEach(id => {
        cy.get(`input#doc-check-${id}`, { timeout: 20000 })
          .scrollIntoView()
          .check({ force: true });
      });
    } else {
      // Fallback: marca el primer documento visible
      cy.get(CHK_DOC_PATTERN, { timeout: 20000 })
        .first()
        .scrollIntoView()
        .check({ force: true });
    }
  };

  const pasarAlPanelDerecho = () => {
    BTN_ADD_TO_RIGHT().click({ force: true });
    // Alguna verificación ligera de que se movieron (ajusta a tu UI si tienes un panel/título)
    cy.contains(/Documentos para Transferir/i).should('exist');
  };

  const transferirFinal = () => {
    cy.get(BTN_TRANSFER_FINAL).click({ force: true });
    cy.wait('@transferir').its('response.statusCode').should('be.oneOf', [200, 201, 204]);
  };

  // ===== Setup =====
  beforeEach(() => {
    loginIfNeeded();
    cy.viewport(1920, 1080);
    goToPage();
  });

  // ===== Caso principal (éxito) =====
  it('Transfiere documentos de María a Pedro filtrando y moviendo al panel derecho', () => {
    // 1) Origen y destino
    selectInSelect2(SEL_ORIGEN,  'Maria');
    selectInSelect2(SEL_DESTINO, 'Pedro');

    // 2) Asegurar pestaña Documentos
    cy.get(TAB_DOCUMENTOS).click({ force: true });

    // 3) Abrir filtros y aplicar
    abrirAplicarFiltros();

    // 4) Seleccionar documentos (IDs concretos o primero visible)
    seleccionarDocumentos();

    // 5) Pasar al panel derecho (+Transferir del centro)
    pasarAlPanelDerecho();

    // 6) Transferir (botón final)
    transferirFinal();
  });
});
