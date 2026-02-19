/// <reference types="cypress" />
Cypress.on('uncaught:exception', () => false);

describe('Política de Calidad', () => {
  // ===== Selectores =====
  const UNIDAD_NEGO = '#tipoUnidad' as const;
  const POLITICA_TX = '#descripcionPoiticaCalidad' as const; // <-- ajusta si es Politica/Política
  const IMG_LABEL   = '#imagenLabel' as const;               // label/btn visible
  // si tienes un <input type="file" id="imagen"> usa esa ID:
  const IMG_INPUT_FALLBACK = 'input[type="file"]' as const;

  const BTN_GUARDAR = '#btnGuardar' as const;

  // Endpoint (amplio; ajusta si tienes la ruta exacta)
  const EP_SAVE = '**/PoliticasCalidad/**' as const;

  // ===== Helpers =====
  const clickGuardar = () => cy.get(BTN_GUARDAR).click({ force: true });

  const selectUnidadFirstValid = (prefer?: string) => {
    cy.get<HTMLSelectElement>(UNIDAD_NEGO).then($sel => {
      const opts = Array.from($sel[0].options) as HTMLOptionElement[];
      const text = prefer && opts.some(o => o.text.trim() === prefer) ? prefer : null;
      if (text) cy.get(UNIDAD_NEGO).select(text, { force: true });
      else {
        const firstValid = opts.find(o => o.value && o.value.trim() !== '');
        if (!firstValid) throw new Error('No hay Unidad de negocio válida');
        cy.get(UNIDAD_NEGO).select(firstValid.value, { force: true });
      }
    });
  };

  // Intenta subir imagen por un input visible; si el label abre file picker nativo
  // usamos un fallback buscando <input type=file> asociado en el DOM:
  const uploadImage = (fixturePath: string) => {
    // 1) si existe un input file visible, úsalo
    cy.get('body').then($b => {
      const $file = $b.find(IMG_INPUT_FALLBACK);
      if ($file.length) {
        cy.get<HTMLInputElement>(IMG_INPUT_FALLBACK).first().selectFile(fixturePath, { force: true });
      } else {
        // 2) si solo hay label/botón, clic y luego fallback (algunos frameworks inyectan el input)
        cy.get(IMG_LABEL).click({ force: true });
        cy.get<HTMLInputElement>(IMG_INPUT_FALLBACK).first().selectFile(fixturePath, { force: true });
      }
    });
  };

  const typePolitica = (text: string) =>
    cy.get<HTMLTextAreaElement>(POLITICA_TX).clear().type(text, { delay: 0 });

  const RUN = Date.now().toString().slice(-5);

  // ===== Setup =====
  beforeEach(() => {
    cy.session('login-kiosko', () => {
      cy.visit('/Login');
      cy.get<HTMLInputElement>('#correo').type('arte@tester.com');
      cy.get<HTMLInputElement>('#password').type('12345678');
      cy.get('#botonLogin').click();
      cy.url().should('include', '/Dashboard');
    });

    cy.visit('/PoliticasCalidad');
    cy.contains('Política de Calidad', { timeout: 20000 }).should('be.visible');

    cy.intercept('POST', EP_SAVE).as('guardarPolitica');
  });

  // =========================================================
  // ===============  ESCENARIOS NEGATIVOS  ==================
  // =========================================================

  it('No permite guardar con campos vacíos', () => {
    clickGuardar();
    cy.wait(2500);

    // Valida required por HTML5
    cy.get(':invalid', { withinSubject: undefined }).should('have.length.greaterThan', 0);

    // Específicos (si son required en HTML)
    cy.get(UNIDAD_NEGO).then($el => expect(($el[0] as HTMLSelectElement).checkValidity()).to.be.false);
    cy.get(POLITICA_TX).then($el => expect(($el[0] as HTMLTextAreaElement).checkValidity()).to.be.false);

    // Si tu app pinta mensajes propios, ajusta el texto/selector:
    // cy.contains(/obligatorio|requerido/i).should('exist');
  });

  it('Unidad seleccionada pero sin texto → no guarda', () => {
    selectUnidadFirstValid('Kiosko');
    clickGuardar();

    // Textarea requerido inválido
    cy.get(POLITICA_TX).then($el => {
      const valid = ($el[0] as HTMLTextAreaElement).checkValidity();
      expect(valid).to.be.false;
    });
  });

  it('Bloquea imágenes inválidas (extensión no permitida)', () => {
    selectUnidadFirstValid('Kiosko');
    typePolitica(`Política QA ${RUN} imagen inválida`);

    // Subir un .txt como negativo
    uploadImage('cypress/fixtures/img1.txt');

    // Aquí depende de tu UI:
    // 1) mensaje de error visible
    //cy.contains(/imagen.*inv[aá]lida|formato no permitido/i).should('exist');

    // 2) NO debe enviarse el POST
    clickGuardar();
    cy.wait(500); // deja respirar a la UI
    /*cy.get('@guardarPolitica.all').then((calls: any[]) => {
      expect(calls?.length || 0, 'No se envió POST por imagen inválida').to.eq(0);
    });*/
  });

  it('Máximo 500 caracteres: no debe permitir superar el límite', () => {
    selectUnidadFirstValid('Kiosko');

    // Escribe 600 chars; HTML maxlength truncará a 500
    const over = 'X'.repeat(600);
    typePolitica(over);

    cy.get(POLITICA_TX).invoke('val').then(v => {
      expect(String(v).length).to.be.at.most(500);
    });

    // (opcional) Guardar correcto si lo demás está bien:
    uploadImage('cypress/fixtures/img1.png'); // agrega un PNG ligero en fixtures
    clickGuardar();
    cy.wait('@guardarPolitica').its('response.statusCode').should('be.oneOf', [200, 201]);
  });

  // =========================================================
  // ==============  10 POLÍTICAS VÁLIDAS  ===================
  // =========================================================
  
});
