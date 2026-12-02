import { Hono } from 'hono'
import { renderer } from './renderer'

const ROLES = ['piloto', 'cañonero', 'ingeniero']
const CREW_NUMBERS = [1, 2, 3]

const app = new Hono()

app.use(renderer)

app.get('/', (c) => {
  return c.render(
    <>
      <section id="start-screen">
        <div class="start-panel">
          <h1>Espacio Z</h1>
          <p class="intro">Crea tu equipo y tu tripulación antes de despegar</p>

          <form id="start-form" autocomplete="off">
            <label class="team-field">
              Nombre del equipo
              <input id="team-name" name="teamName" maxlength="30" placeholder="Ej. Halcones Azules" />
            </label>

            <div class="crew-grid">
              {CREW_NUMBERS.map((n) => (
                <fieldset class="crew-form" id={`crew-form-${n}`}>
                  <legend>Tripulante {n}</legend>

                  <label>
                    Me llamo
                    <input name={`name${n}`} maxlength="16" />
                  </label>

                  <label>
                    Soy el/la
                    <select name={`role${n}`}>
                      <option value="">Elige un rol</option>
                      {ROLES.map((role) => (
                        <option value={role}>{role}</option>
                      ))}
                    </select>
                  </label>

                  <label class="age-label">
                    Tengo
                    <input name={`age${n}`} type="number" min="1" max="120" inputmode="numeric" />
                    años
                  </label>

                  <label>
                    Soy de
                    <input name={`town${n}`} maxlength="16" />
                  </label>
                </fieldset>
              ))}
            </div>

            <p id="start-error" role="alert"></p>
            <button id="start-submit" type="submit">¡Comenzar entrenamiento!</button>
          </form>
        </div>
      </section>

      <div id="game-container"></div>
      <script src="/static/phaser.min.js"></script>
      <script src="/static/espacio-z.js"></script>
      <script src="/static/start-screen.js"></script>
    </>
  )
})

export default app
