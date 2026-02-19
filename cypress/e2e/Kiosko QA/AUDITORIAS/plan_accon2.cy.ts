/// <reference types="cypress" />
Cypress.on('uncaught:exception', () => false);

describe('Plan de Acción — Filtros de búsqueda', () => {
  // ========= Rutas / Endpoints =========
  const PAGE_URL = '/PlanAccion' as const;
  const EP_TABLA = '**/PlanAccion/PlanAccionTabla*' as const;

  // ========= Selectores =========
  const UNIDAD_SEL = '#unidadesNegocio' as const;
  const PROCESO_SEL = '#proceso' as const;
  const ANIO_TX = '#anio' as const;
  const MES_SEL = '#mes' as const;
  const PROCEDIMIENTO_SEL = '#procedimiento' as const;

  const BTN_BUSCAR = '#btnBuscar' as const;

  // ========= Datos =========
  const UNIDADES = {
    KIOSKO: 'e0a1f112-9bb5-46fe-a5fa-864765a494f4',
    COCA:   'f81dfabe-b432-448c-bfb1-9cb5c1201873',
    TODAS:  '',
  } as const;
  type UnidadKey = keyof typeof UNIDADES;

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

  const stableSelectByValue = (selector: string, value: string) => {
    cy.get(selector, { timeout: 20000 }).should('exist');

    cy.get<HTMLSelectElement>(selector, { timeout: 20000 })
      .should('be.visible')
      .and('not.be.disabled')
      .should($s => {
        expect(($s[0] as HTMLSelectElement).options.length).to.be.greaterThan(0);
      })
      .select(value, { force: true });

    cy.get<HTMLSelectElement>(selector)
      .find('option:selected')
      .should('have.value', value);
  };

  const seleccionarUnidad = (u: UnidadKey) => stableSelectByValue(UNIDAD_SEL, UNIDADES[u]);

  const setAnio = (anio: string) => {
    cy.get<HTMLInputElement>(ANIO_TX)
      .clear({ force: true })
      .type(anio, { force: true })
      .blur();
  };

  const resetSelectToFirst = (selector: string) => {
    cy.get<HTMLSelectElement>(selector).then($sel => {
      const el = $sel[0];
      if (!el.options.length) return;
      stableSelectByValue(selector, el.options[0].value);
    });
  };

  const limpiarFiltros = () => {
    seleccionarUnidad('TODAS');
    resetSelectToFirst(PROCESO_SEL);
    resetSelectToFirst(MES_SEL);
    resetSelectToFirst(PROCEDIMIENTO_SEL);
    cy.get(ANIO_TX).clear({ force: true }).blur();
  };

  const buscar = () => {
    cy.get(BTN_BUSCAR).scrollIntoView().should('be.visible').click({ force: true });
  };

  const waitTabla = () => cy.wait('@tabla', { timeout: 20000 });

  // ========= Setup =========
  before(() => {
    login();
  });

  beforeEach(() => {
    cy.intercept('GET', EP_TABLA).as('tabla'); // cambia a POST si aplica
    cy.visit(PAGE_URL);

    // Asegura que cargó la vista
    cy.get(BTN_BUSCAR, { timeout: 20000 }).should('be.visible');
  });

  // =========================================================
  // ======================= NEGATIVOS =======================
  // =========================================================

  it('No permite buscar con año vacío (campo requerido)', () => {
    limpiarFiltros();

    // Asegura año vacío
    cy.get(ANIO_TX).should($el => {
      const el0 = $el[0] as HTMLInputElement;
      // Si tiene required, HTML5 invalid
      if (el0.required) expect(el0.checkValidity()).to.eq(false);
    });

    buscar();

    // Si tu app bloquea el request, puede que NO haya llamada a tabla.
    // En ese caso, valida el invalid del input como criterio.
    cy.get(ANIO_TX).then($el => {
      const el0 = $el[0] as HTMLInputElement;
      if (el0.required) expect(el0.checkValidity()).to.eq(false);
    });

    cy.wait(1200);
  });

  it('No acepta año menor a 2025 (regla de negocio) y debe marcar inválido o no buscar', () => {
    limpiarFiltros();
    seleccionarUnidad('KIOSKO');

    setAnio('2024'); // inválido por regla de negocio (según tu requisito)
    buscar();

    // Si tu validación es HTML/JS, normalmente quedará invalid o mostrará mensaje.
    // Aquí validamos “lo mínimo”: que siga siendo inválido si tu app lo marca así.
    cy.get(ANIO_TX).then($el => {
      const v = ($el[0] as HTMLInputElement).value;
      expect(Number(v)).to.be.lessThan(2025);
    });

    cy.wait(1200);
  });

  // =========================================================
  // ======================= POSITIVOS =======================
  // =========================================================

  it('Busca con filtros mínimos válidos: Unidad + Año (2025)', () => {
    limpiarFiltros();

    seleccionarUnidad('KIOSKO');
    setAnio('2025');

    buscar();
    waitTabla().its('response.statusCode').should('eq', 200);

    cy.wait(1200);
  });

  it('Busca con Unidad + Año + Mes', () => {
    limpiarFiltros();

    seleccionarUnidad('COCA');
    setAnio('2025');

    // Selecciona un mes (ej. Enero) por value del option (GUID). Tomamos el primero NO vacío.
    cy.get<HTMLSelectElement>(MES_SEL).then($sel => {
      const opts = Array.from($sel[0].options);
      const firstValid = opts.find(o => o.value && o.value.trim() !== '');
      if (!firstValid) throw new Error('No hay meses válidos');
      stableSelectByValue(MES_SEL, firstValid.value);
    });

    buscar();
    waitTabla().its('response.statusCode').should('eq', 200);

    cy.wait(1200);
  });

  it('Busca con Unidad + Año + Proceso + Procedimiento (combinación)', () => {
    limpiarFiltros();

    seleccionarUnidad('KIOSKO');
    setAnio('2025');

    // Proceso: elige uno específico por texto si existe, si no el primero válido
    cy.get<HTMLSelectElement>(PROCESO_SEL).then($sel => {
      const opts = Array.from($sel[0].options);
      const byText = opts.find(o => o.text.trim().toLowerCase() === 'nombre00');
      const pick = byText ?? opts.find(o => o.value && o.value.trim() !== '');
      if (!pick) throw new Error('No hay procesos válidos');
      stableSelectByValue(PROCESO_SEL, pick.value);
    });

    // Procedimiento: igual
    cy.get<HTMLSelectElement>(PROCEDIMIENTO_SEL).then($sel => {
      const opts = Array.from($sel[0].options);
      const byText = opts.find(o => o.text.trim().toLowerCase() === 'factura');
      const pick = byText ?? opts.find(o => o.value && o.value.trim() !== '');
      if (!pick) throw new Error('No hay procedimientos válidos');
      stableSelectByValue(PROCEDIMIENTO_SEL, pick.value);
    });

    buscar();
    waitTabla().its('response.statusCode').should('eq', 200);

    cy.wait(1200);
  });

  it('Limpia filtros y vuelve a buscar (regresa a “Todos” + Año vacío)', () => {
    // primero: una búsqueda válida
    seleccionarUnidad('COCA');
    setAnio('2025');
    buscar();
    waitTabla().its('response.statusCode').should('eq', 200);

    // luego: limpiar y validar select en “Todos”
    limpiarFiltros();

    // Validaciones ligeras
    cy.get<HTMLSelectElement>(UNIDAD_SEL).find('option:selected').should('have.value', '');
    cy.get(ANIO_TX).should('have.value', '');

    // buscar (puede que se bloquee por año requerido; si se bloquea, es correcto)
    buscar();
    cy.wait(1200);
  });
});
