// cypress/e2e/catalogo-documentos.cy.ts

describe('Catálogo de Documentos - Crear nuevo documento', () => {
  // ===== Selectores =====
  const BTN_MENU        = 'button[data-bs-target="#sidebarMenu"]' as const;
  const LINK_DOCUMENTOS = () => cy.contains('span', 'Documentos');
  const LINK_CAT_DOCS   = () => cy.get('a[href="/CatalogoDocumentos"]');
  const BTN_NUEVO       = 'button[data-bs-target="#modalDocumento"]' as const;
  const MODAL_BY_TITLE  = () => cy.contains('h5,h4', 'Nuevo Documento').parents('.modal');

  const SEL_TIPO_DOC    = '#tipoDocumentoModal' as const;
  const INP_VIGENCIA    = '#vigencia' as const;
  const SEL_UNIDAD      = '#tipoUnidad' as const;
  const INP_ICONO       = '#iconoDoc' as const;                 // input oculto real
  const TXT_DESCRIPCION = '#descripcionDocumento' as const;
  const BTN_GUARDAR     = '#btnGuardar' as const;

  const SAVE_ENDPOINT   = '**/CatalogoDocumentos/CreateCatalogoDocumentos*' as const;

  // ===== Helpers tipados =====
  const selectFirstOptionSkippingEmpty = (select: string) => {
    cy.get<HTMLSelectElement>(select)
      .find('option')
      .then(($opts: JQuery<HTMLOptionElement>) => {
        const idx = $opts[0]?.value === '' ? 1 : 0;
        cy.get(select).select($opts[idx].value);
      });
  };

  const selectFirstValidOption = (select: string) => {
    cy.get<HTMLSelectElement>(select)
      .find('option')
      .then(($opts: JQuery<HTMLOptionElement>) => {
        const valid = [...$opts].find(o => o.value && o.value.trim() !== '');
        if (!valid) throw new Error(`No hay opción válida en ${select}`);
        cy.get(select).select(valid.value);
      });
  };

  let rowsBefore = 0;

  beforeEach(() => {
    // Login + navegar
    cy.visit('/Login');
    cy.get<HTMLInputElement>('#correo').type('arte@tester.com');
    cy.get<HTMLInputElement>('#password').type('12345678');
    cy.get('#botonLogin').click();

    cy.get(BTN_MENU).click({ force: true });
    LINK_DOCUMENTOS().click({ force: true });
    LINK_CAT_DOCS().click({ force: true });

    // Intercept de guardado
    cy.intercept('POST', SAVE_ENDPOINT).as('guardarDoc');

    // Abrir modal
    cy.get(BTN_NUEVO).first().click();
    MODAL_BY_TITLE().as('modal').should('be.visible');
  });

  it('Validaciones requeridas (sin llenar campos)', () => {
    cy.get('@modal').within(() => {
      cy.get(BTN_GUARDAR).click();
      // En vez de wait, espera por un indicador de error real (texto/estilo)
      cy.contains(/tipo del documento/i, { matchCase: false, timeout: 8000 }).should('exist');
      // o validar botón deshabilitado si aplica:
      // cy.get(BTN_GUARDAR).should('be.disabled');
    });
  });

  it('Crear documento completo y válido', () => {
    // Guardar número de filas antes de crear
    cy.get('table tbody tr')
      .its('length')
      .then(n => { rowsBefore = Number(n); });

    const sufijo = Date.now().toString().slice(-6);
    const desc   = `Documento QA ${sufijo} - con icono`;

    cy.get('@modal').within(() => {
      // Tipo de documento (salta vacío si existe)
      selectFirstOptionSkippingEmpty(SEL_TIPO_DOC);

      // Vigencia
      cy.get<HTMLInputElement>(INP_VIGENCIA).clear().type('12');

      // Unidad de negocio (primera válida)
      selectFirstValidOption(SEL_UNIDAD);

      // Icono (input oculto)
      cy.get(INP_ICONO).selectFile('cypress/fixtures/icono.png', { force: true });

      // Descripción
      cy.get<HTMLTextAreaElement>(TXT_DESCRIPCION).clear().type(desc);

      // Guardar
      cy.get(BTN_GUARDAR).click();
    });

    // Esperar backend y validar status
    cy.wait('@guardarDoc', { timeout: 20000 })
      .its('response.statusCode')
      .should('be.oneOf', [200, 201, 204]);

    // Modal cerrado
    cy.get('@modal').should('not.be.visible');

    // Verificar que la tabla ahora tiene más filas
    cy.get('table tbody tr', { timeout: 10000 })
      .its('length')
      .should(after => {
        expect(Number(after)).to.be.greaterThan(rowsBefore);
      });

    // Alternativa: validar que aparece la descripción
    // cy.contains('table tbody tr td', desc, { timeout: 10000 }).should('be.visible');
  });
});
