describe('Login - Kiosko', () => {
    it('Login exitoso', () => {
        cy.loginKiosko(); // usa usuario y pass por defecto
        cy.url().should('include', '/DashboardAdministrador');
    });

    it('Contraseña incorrecta', () => {
        cy.loginKiosko('ana@test.com', 'contraseñamal');
        // aquí podrías validar mensaje de error
        // cy.get('.mensaje-error').should('contain', 'Contraseña incorrecta');
    });

    it('Correo incorrecto', () => {
        cy.loginKiosko('correo-falso@ejemplo.com', '12345678');
        // cy.get('.mensaje-error').should('contain', 'Usuario no encontrado');
    });

    it('Solo correo ingresado', () => {
        cy.visit('/Login');
        cy.get('#correo').type('ana@test.com.com');
        cy.get('#botonLogin').click();

        cy.get<HTMLInputElement>('#password').then(($el) => {
            expect($el[0].validationMessage).to.exist;
        });
    });

    it('Solo contraseña ingresada', () => {
        cy.visit('/Login');
        cy.get('#password').type('12345678');
        cy.get('#botonLogin').click();

        cy.get<HTMLInputElement>('#correo').then(($el) => {
            expect($el[0].validationMessage).to.exist;
        });
    });

    it('Campos vacíos', () => {
        cy.visit('/Login');
        cy.get('#botonLogin').click();

        cy.get<HTMLInputElement>('#correo').then(($el) => {
            expect($el[0].validationMessage).to.exist;
        });

        cy.get<HTMLInputElement>('#password').then(($el) => {
            expect($el[0].validationMessage).to.exist;
        });
    });
});

//Login Status
it('Login responde con status 200', () => {
  // Interceptar la petición de login
  cy.intercept('POST', '**/Login').as('loginRequest');

  // Visitar login y llenar credenciales
  cy.visit('/Login');
  cy.get('#correo').type('ana@test.com', { log: false });
  cy.get('#password').type('12345678', { log: false });
  cy.get('#botonLogin').click();

  // Esperar la petición y validar el status
  cy.wait('@loginRequest')
    .its('response.statusCode')
    .should('be.oneOf', [200, 302]); // 302 si hay redirección

  // Confirmar que redirige correctamente
  cy.url().should('include', '/Dashboard');
});

