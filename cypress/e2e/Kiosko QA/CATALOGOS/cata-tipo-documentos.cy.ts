// cypress/e2e/tipo-documento.cy.ts

describe('Catálogo de tipos de documento', () => {
  const inputNombre = '#nombreTipoDocumento' as const;
  const inputCodigo = '#codigoTipoDocumento' as const;
  const btnGuardar  = '#btnGuardar' as const;

  // Helpers tipados
  const getInput = (sel: string) => cy.get<HTMLInputElement>(sel);
  const mustBeInvalid = (sel: string) =>
    getInput(sel).invoke('prop', 'validity').its('valid').should('eq', false);
  const validationMsg = (sel: string) =>
    getInput(sel).invoke('prop', 'validationMessage');

  beforeEach(() => {
    cy.visit('/Login');

    // Login
    cy.get('#correo').type('arte@tester.com');
    cy.get('#password').type('12345678');
    cy.get('#botonLogin').click();

    // Navegar al catálogo
    cy.contains('button', 'Menú').click();
    cy.contains('span', 'Catálogos').click();
    cy.contains('span', 'Catalogo de Tipo Documento').click();

    // Abrir modal "Nuevo tipo de documento"
    cy.get('button[data-bs-target="#modalTipoDocumento"]').click();
    cy.get('#modalTipoDocumento').should('be.visible');
  });

  it('Validaciones requeridas: campos vacíos', () => {
    cy.get(btnGuardar).click();

    // Requeridos via HTML5 
    mustBeInvalid(inputNombre);
    mustBeInvalid(inputCodigo);

    // mensaje nativo si tu navegador lo expone
    // validationMsg(inputNombre).should('not.be.empty');
    // validationMsg(inputCodigo).should('not.be.empty');
  });

  it('Crear validación correcta', () => {
    getInput(inputNombre).clear().type('Factura');
    getInput(inputCodigo).clear().type('FAC123');
    cy.get(btnGuardar).click();

    cy.contains('td', 'Factura', { timeout: 10000 }).should('be.visible');
    cy.contains('td', 'FAC123',  { timeout: 10000 }).should('be.visible');
  });

  it('Código inválido: minúsculas no permitidas', () => {
    getInput(inputNombre).clear().type('Nota');
    getInput(inputCodigo).clear().type('abc123'); // minúsculas
    cy.get(btnGuardar).click();

    // patternMismatch (regex del input)
    getInput(inputCodigo).invoke('prop', 'validity').its('patternMismatch').should('eq', true);
    // (Opcional) validationMsg(inputCodigo).should('match', /pattern|patrón|mayúsc/i);
  });

  it('Código inválido: más de 10 caracteres', () => {
    getInput(inputNombre).clear().type('Contrato');
    getInput(inputCodigo).clear().type('CODIGODEMAS10'); // 13 chars
    cy.get(btnGuardar).click();

    // tooLong (maxlength)
    getInput(inputCodigo).invoke('prop', 'validity').its('tooLong').should('eq', true);
    // (Opcional) validationMsg(inputCodigo).should('match', /10|long|límite/i);
  });
});
