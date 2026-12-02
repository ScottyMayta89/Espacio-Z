// Pantalla de inicio: lee el formulario del equipo y arranca el juego.
// No depende de Phaser: el envío siempre se controla aquí, aunque el motor falle al cargar.
(function () {
  const ROLES = ['piloto', 'cañonero', 'ingeniero'];
  const form = document.getElementById('start-form');
  const errorBox = document.getElementById('start-error');
  const startScreen = document.getElementById('start-screen');

  function readCrewForm(formEl) {
    const errors = [];
    const teamName = formEl.elements.teamName.value.trim();
    if (!teamName) errors.push('Escribe el nombre del equipo');

    const crew = [1, 2, 3].map((n) => {
      const name = formEl.elements[`name${n}`].value.trim();
      const role = formEl.elements[`role${n}`].value;
      const ageRaw = formEl.elements[`age${n}`].value.trim();
      const age = Number(ageRaw);
      const hometown = formEl.elements[`town${n}`].value.trim();

      if (!name) errors.push(`Tripulante ${n}: escribe el nombre`);
      if (!ROLES.includes(role)) errors.push(`Tripulante ${n}: elige un rol`);
      if (!ageRaw || !Number.isInteger(age) || age < 1 || age > 120) {
        errors.push(`Tripulante ${n}: escribe una edad válida (1-120)`);
      }
      if (!hometown) errors.push(`Tripulante ${n}: escribe la ciudad de origen`);

      return { name, role, age, hometown };
    });

    return { teamName, crew, errors };
  }

  form.addEventListener('submit', (event) => {
    // Siempre evitar el envío nativo (que recargaría la página con los datos en la URL)
    event.preventDefault();

    const { teamName, crew, errors } = readCrewForm(form);
    if (errors.length > 0) {
      errorBox.textContent = errors.join('. ') + '.';
      return;
    }

    if (typeof startEspacioZ !== 'function' || typeof Phaser === 'undefined') {
      errorBox.textContent = 'No se pudo cargar el motor del juego. Recarga la página.';
      return;
    }

    errorBox.textContent = '';
    try {
      startEspacioZ(teamName, crew);
      startScreen.hidden = true;
    } catch (err) {
      errorBox.textContent = 'Error al iniciar el juego: ' + err.message;
    }
  });
})();
