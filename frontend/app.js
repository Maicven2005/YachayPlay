const API_BASE_KEY = "yachayplay_api_base";
const AUTH_KEY = "yachayplay_auth";
const QUEUE_KEY = "yachayplay_offline_queue";

const demoStudents = [
  {
    id: "demo-ana",
    nombre: "Ana",
    apellido: "Quispe",
    grado: 2,
    seccion: "A",
    lengua_materna: "quechua",
    estado_semaforo: "verde",
    progreso_alumnos: [{ nivel_matematica: 2, nivel_lectura: 2, nivel_escritura: 1, puntaje_total: 820, racha_dias: 4, dias_sin_actividad: 0, en_riesgo: false }]
  },
  {
    id: "demo-marco",
    nombre: "Marco",
    apellido: "Huaman",
    grado: 3,
    seccion: "A",
    lengua_materna: "quechua",
    estado_semaforo: "rojo",
    progreso_alumnos: [{ nivel_matematica: 1, nivel_lectura: 1, nivel_escritura: 1, puntaje_total: 240, racha_dias: 0, dias_sin_actividad: 8, en_riesgo: true }]
  },
  {
    id: "demo-lucia",
    nombre: "Lucia",
    apellido: "Ramos",
    grado: 4,
    seccion: "B",
    lengua_materna: "espanol",
    estado_semaforo: "amarillo",
    progreso_alumnos: [{ nivel_matematica: 3, nivel_lectura: 2, nivel_escritura: 2, puntaje_total: 1320, racha_dias: 2, dias_sin_actividad: 3, en_riesgo: false }]
  }
];

const demoExercises = [
  {
    id: "m1",
    tipo: "matematica",
    nivel: 1,
    pregunta_es: "En el Mercado Modelo, Ana tiene 3 papas y compra 2 mas. Cuantas papas tiene?",
    pregunta_qu: "Anap 3 papan kan, 2 aswan rantin. Mayk'a papan kan kunan?",
    opciones: [{ texto_es: "4", correcto: false }, { texto_es: "5", correcto: true }, { texto_es: "6", correcto: false }, { texto_es: "7", correcto: false }]
  },
  {
    id: "m2",
    tipo: "matematica",
    nivel: 2,
    pregunta_es: "En la feria habia 15 cuyes. Se vendieron 6. Cuantos quedan?",
    pregunta_qu: "15 kuy karqan. 6 rantikorqan. Mayk'a kuy qhipan?",
    opciones: [{ texto_es: "8", correcto: false }, { texto_es: "9", correcto: true }, { texto_es: "10", correcto: false }, { texto_es: "11", correcto: false }]
  },
  {
    id: "l1",
    tipo: "lectura",
    nivel: 1,
    pregunta_es: "Que significa YACHAY en quechua?",
    pregunta_qu: "YACHAY rimaypichu imatam niyta munan?",
    opciones: [{ texto_es: "Jugar", correcto: false }, { texto_es: "Aprender", correcto: true }, { texto_es: "Correr", correcto: false }, { texto_es: "Comer", correcto: false }]
  },
  {
    id: "l2",
    tipo: "lectura",
    nivel: 2,
    pregunta_es: "Lee: Mario Kotoshman rin. A donde va Mario?",
    pregunta_qu: "Mario Kotoshman rin. Maypitam Mario rin?",
    opciones: [{ texto_es: "Al rio", correcto: false }, { texto_es: "A Kotosh", correcto: true }, { texto_es: "Al mercado", correcto: false }, { texto_es: "A su casa", correcto: false }]
  }
];

const state = {
  route: "dashboard",
  auth: readJSON(AUTH_KEY, null),
  apiBase: localStorage.getItem(API_BASE_KEY) || "http://localhost:3000/api",
  online: navigator.onLine,
  students: demoStudents,
  dashboard: null,
  selectedStudentId: "demo-ana",
  filters: { search: "", grade: "todos", status: "todos" },
  game: {
    type: "matematica",
    level: 1,
    index: 0,
    correct: 0,
    streak: 0,
    startedAt: Date.now(),
    answered: false,
    feedback: "",
    answers: [],
    exercises: demoExercises.filter((item) => item.tipo === "matematica")
  }
};

const app = document.querySelector("#app");

window.addEventListener("online", () => {
  state.online = true;
  toast("Conexion recuperada. Puedes sincronizar sesiones pendientes.");
  render();
});

window.addEventListener("offline", () => {
  state.online = false;
  toast("Modo offline activo. Las sesiones se guardaran en este equipo.");
  render();
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

await boot();

async function boot() {
  await loadDashboard();
  render();
}

function render() {
  app.innerHTML = `
    <header class="topbar">
      <div class="brand">
        <img src="./assets/icon.svg" alt="YachayPlay" />
        <div>YachayPlay<br /><small>EIB Huanuco</small></div>
      </div>
      <nav class="nav" aria-label="Vistas">
        ${navButton("dashboard", "Tablero")}
        ${navButton("students", "Alumnos")}
        ${navButton("game", "Modo alumno")}
        ${navButton("ai", "Yachay AI")}
        ${navButton("settings", "Ajustes")}
      </nav>
      <span class="status-pill"><i class="dot ${state.online ? "online" : ""}"></i>${state.online ? "En linea" : "Offline"}</span>
    </header>
    <main class="page">${view()}</main>
  `;
  bindEvents();
}

function navButton(route, label) {
  return `<button class="${state.route === route ? "active" : ""}" data-route="${route}">${label}</button>`;
}

function view() {
  const routes = {
    dashboard: dashboardView,
    students: studentsView,
    game: gameView,
    ai: aiView,
    settings: settingsView
  };
  return routes[state.route]();
}

function dashboardView() {
  const summary = summaryData();
  return `
    <section class="hero-band">
      <div class="hero-copy">
        <p class="eyebrow">PWA offline bilingue</p>
        <h1>Aprender jugando, medir sin perder el contexto.</h1>
        <p class="lead">Tablero docente y experiencia de juego para primaria rural de Huanuco, con quechua y espanol, alertas tempranas y sesiones que se guardan aun sin internet.</p>
        <div class="quick-actions">
          <button class="action-tile" data-route="game"><span class="icon">▶</span><div><strong>Iniciar juego</strong><span>Matematica o lectura</span></div></button>
          <button class="action-tile" data-route="students"><span class="icon">+</span><div><strong>Agregar alumno</strong><span>Registro rapido</span></div></button>
          <button class="action-tile" data-sync><span class="icon">↻</span><div><strong>Sincronizar</strong><span>${queue().length} pendientes</span></div></button>
        </div>
      </div>
      <aside class="panel teacher-login">
        <h2>${state.auth?.docente ? `Hola, ${escapeHTML(state.auth.docente.nombre)}` : "Acceso docente"}</h2>
        ${state.auth?.token ? loggedPanel() : loginForm()}
      </aside>
    </section>
    <section class="metrics-grid">
      ${metric("Alumnos", summary.total_alumnos, "Matriculados activos")}
      ${metric("Activos", summary.alumnos_activos, "Ultimos dias")}
      ${metric("En riesgo", summary.alumnos_en_riesgo, "Requieren seguimiento")}
      ${metric("Nivel promedio", summary.nivel_matematica_promedio, "Matematica")}
    </section>
    <section class="two-col">
      <div class="panel">
        <h2>Alertas docentes</h2>
        <div class="alert-list">${alertItems()}</div>
      </div>
      <div class="panel">
        <h2>Avance del aula</h2>
        <div class="student-grid">${studentCards(filteredStudents().slice(0, 3))}</div>
      </div>
    </section>
  `;
}

function loggedPanel() {
  return `
    <p class="muted">Sesion conectada al backend: ${escapeHTML(state.apiBase)}</p>
    <button class="button" data-refresh>Actualizar tablero</button>
    <button class="ghost-button" data-logout>Cerrar sesion</button>
  `;
}

function loginForm() {
  return `
    <p class="muted">Puedes entrar con tu backend o seguir en modo demo para la presentacion.</p>
    <label>Correo<input id="login-email" type="email" placeholder="docente@ugel.gob.pe" /></label>
    <label>Contrasena<input id="login-password" type="password" placeholder="********" /></label>
    <button class="button" data-login>Entrar</button>
    <button class="ghost-button" data-demo>Usar demo</button>
  `;
}

function metric(label, value, hint) {
  return `<article class="metric-card"><span>${label}</span><strong>${value}</strong><small class="muted">${hint}</small></article>`;
}

function studentsView() {
  return `
    <section class="panel">
      <h2>Alumnos</h2>
      <div class="toolbar">
        <label>Buscar<input id="search" value="${escapeHTML(state.filters.search)}" placeholder="Nombre, apellido o grado" /></label>
        <label>Grado<select id="grade">${option("todos", "Todos", state.filters.grade)}${[1, 2, 3, 4, 5, 6].map((g) => option(String(g), `${g}. grado`, state.filters.grade)).join("")}</select></label>
        <label>Estado<select id="status">${option("todos", "Todos", state.filters.status)}${option("verde", "Activo", state.filters.status)}${option("amarillo", "Observar", state.filters.status)}${option("rojo", "Riesgo", state.filters.status)}</select></label>
        <button class="button" data-refresh>Actualizar</button>
      </div>
      <div class="student-grid">${studentCards(filteredStudents())}</div>
    </section>
    <section class="panel" style="margin-top:16px">
      <h2>Registrar alumno</h2>
      <form class="form-grid" id="student-form">
        <label>Nombre<input name="nombre" required /></label>
        <label>Apellido<input name="apellido" required /></label>
        <label>Grado<select name="grado">${[1, 2, 3, 4, 5, 6].map((g) => `<option value="${g}">${g}. grado</option>`).join("")}</select></label>
        <label>Seccion<input name="seccion" value="A" maxlength="2" /></label>
        <label>Lengua materna<select name="lengua_materna"><option value="quechua">Quechua</option><option value="espanol">Espanol</option><option value="otro">Otra</option></select></label>
        <button class="button" type="submit">Guardar alumno</button>
      </form>
    </section>
  `;
}

function studentCards(students) {
  if (!students.length) return `<div class="empty">No hay alumnos con esos filtros.</div>`;
  return students.map((student) => {
    const progress = progressOf(student);
    const status = student.estado_semaforo || (progress.en_riesgo ? "rojo" : "verde");
    return `
      <article class="student-card">
        <div class="student-head">
          <div>
            <h3>${escapeHTML(student.nombre)} ${escapeHTML(student.apellido)}</h3>
            <small class="muted">${student.grado}. grado ${escapeHTML(student.seccion || "A")} · ${escapeHTML(student.lengua_materna || "quechua")}</small>
          </div>
          <div class="avatar">${initials(student)}</div>
        </div>
        <div class="badge-row">
          <span class="badge ${status === "rojo" ? "danger" : status === "amarillo" ? "warn" : ""}">${statusLabel(status)}</span>
          <span class="badge">${progress.puntaje_total || 0} pts</span>
          <span class="badge">${progress.racha_dias || 0} dias</span>
        </div>
        <div class="progress-bars">
          ${barLine("Mate", progress.nivel_matematica || 1)}
          ${barLine("Lectura", progress.nivel_lectura || 1)}
          ${barLine("Escrit.", progress.nivel_escritura || 1)}
        </div>
        <button class="ghost-button" data-play-student="${student.id}">Jugar como alumno</button>
      </article>
    `;
  }).join("");
}

function gameView() {
  const selected = selectedStudent();
  const exercise = currentExercise();
  return `
    <section class="game-layout">
      <aside class="panel">
        <h2>Modo alumno</h2>
        <label>Alumno<select id="student-select">${state.students.map((student) => option(student.id, `${student.nombre} ${student.apellido}`, state.selectedStudentId)).join("")}</select></label>
        <div style="height:12px"></div>
        <div class="segmented">
          ${gameTypeButton("matematica", "Mate")}
          ${gameTypeButton("lectura", "Lectura")}
          ${gameTypeButton("escritura", "Escrit.")}
        </div>
        <div style="height:14px"></div>
        <button class="button gold" data-new-game>Nueva sesion</button>
        <p class="muted" style="margin-top:14px">La dificultad sube con 3 aciertos seguidos y baja tras 2 errores. Las sesiones offline se guardan para sincronizar despues.</p>
      </aside>
      <section class="game-surface">
        <div class="game-top">
          <div>
            <p class="eyebrow">${escapeHTML(selected?.nombre || "Alumno")} · nivel ${state.game.level}</p>
            <h2>${gameTitle(state.game.type)}</h2>
          </div>
          <span class="status-pill">${state.game.correct}/${state.game.answers.length} correctas</span>
        </div>
        ${exercise ? questionCard(exercise) : `<div class="empty">No hay ejercicios disponibles. Sincroniza el paquete offline o usa modo demo.</div>`}
      </section>
    </section>
  `;
}

function questionCard(exercise) {
  return `
    <div class="question-card">
      <div class="question">
        <strong>${escapeHTML(exercise.pregunta_es)}</strong>
        ${exercise.pregunta_qu ? `<em>${escapeHTML(exercise.pregunta_qu)}</em>` : ""}
      </div>
      <div class="answer-grid">
        ${(exercise.opciones || []).map((answer, index) => answerButton(answer, index)).join("")}
      </div>
      <div class="feedback">${state.game.feedback}</div>
      <button class="button" data-next ${state.game.answered ? "" : "disabled"}>Siguiente</button>
    </div>
  `;
}

function answerButton(answer, index) {
  const chosen = state.game.answers.at(-1);
  const selected = chosen?.index === index;
  const klass = !state.game.answered ? "" : answer.correcto ? "correct" : selected ? "wrong" : "";
  return `<button class="answer ${klass}" data-answer="${index}" ${state.game.answered ? "disabled" : ""}>${escapeHTML(answer.texto_es || answer.texto_qu || String(answer))}</button>`;
}

function aiView() {
  return `
    <section class="two-col">
      <div class="panel">
        <h2>Generador de ejercicios</h2>
        <form id="ai-form" class="form-grid">
          <label>Area<select name="tipo"><option value="matematica">Matematica</option><option value="lectura">Lectura</option><option value="escritura">Escritura</option></select></label>
          <label>Grado<select name="grado">${[1, 2, 3, 4, 5, 6].map((g) => `<option value="${g}">${g}. grado</option>`).join("")}</select></label>
          <label>Nivel<select name="nivel">${[1, 2, 3, 4, 5].map((n) => `<option value="${n}">Nivel ${n}</option>`).join("")}</select></label>
          <label>Subtipo<input name="subtipo" placeholder="suma, vocabulario, comprension" /></label>
          <button class="button" type="submit">Generar</button>
        </form>
      </div>
      <div class="panel">
        <h2>Resultado</h2>
        <div id="ai-result" class="empty">El ejercicio generado aparecera aqui.</div>
      </div>
    </section>
  `;
}

function settingsView() {
  return `
    <section class="panel">
      <h2>Ajustes</h2>
      <div class="form-grid">
        <label>URL de API<input id="api-base" value="${escapeHTML(state.apiBase)}" /></label>
        <button class="button" data-save-api>Guardar API</button>
        <button class="ghost-button" data-sync>Sincronizar pendientes (${queue().length})</button>
        <button class="ghost-button" data-cache>Descargar paquete offline</button>
      </div>
    </section>
  `;
}

function bindEvents() {
  document.querySelectorAll("[data-route]").forEach((button) => button.addEventListener("click", () => setRoute(button.dataset.route)));
  document.querySelector("[data-login]")?.addEventListener("click", login);
  document.querySelector("[data-demo]")?.addEventListener("click", useDemo);
  document.querySelector("[data-logout]")?.addEventListener("click", logout);
  document.querySelector("[data-refresh]")?.addEventListener("click", loadDashboardAndRender);
  document.querySelector("[data-sync]")?.addEventListener("click", syncOffline);
  document.querySelector("[data-cache]")?.addEventListener("click", cacheExercises);
  document.querySelector("[data-save-api]")?.addEventListener("click", saveApiBase);
  document.querySelector("#search")?.addEventListener("input", (event) => updateFilter("search", event.target.value));
  document.querySelector("#grade")?.addEventListener("change", (event) => updateFilter("grade", event.target.value));
  document.querySelector("#status")?.addEventListener("change", (event) => updateFilter("status", event.target.value));
  document.querySelector("#student-form")?.addEventListener("submit", createStudent);
  document.querySelector("#student-select")?.addEventListener("change", (event) => {
    state.selectedStudentId = event.target.value;
    startGame();
  });
  document.querySelectorAll("[data-game-type]").forEach((button) => button.addEventListener("click", () => {
    state.game.type = button.dataset.gameType;
    startGame();
  }));
  document.querySelector("[data-new-game]")?.addEventListener("click", startGame);
  document.querySelectorAll("[data-answer]").forEach((button) => button.addEventListener("click", () => answerQuestion(Number(button.dataset.answer))));
  document.querySelector("[data-next]")?.addEventListener("click", nextQuestion);
  document.querySelector("#ai-form")?.addEventListener("submit", generateExercise);
  document.querySelectorAll("[data-play-student]").forEach((button) => button.addEventListener("click", () => {
    state.selectedStudentId = button.dataset.playStudent;
    setRoute("game");
  }));
}

function setRoute(route) {
  state.route = route;
  render();
}

async function login() {
  const email = document.querySelector("#login-email").value.trim();
  const password = document.querySelector("#login-password").value;
  if (!email || !password) return toast("Ingresa correo y contrasena.");
  try {
    const data = await api("/auth/login", { method: "POST", body: { email, password }, auth: false });
    state.auth = { token: data.token, docente: data.docente };
    localStorage.setItem(AUTH_KEY, JSON.stringify(state.auth));
    toast(data.mensaje || "Sesion iniciada.");
    await loadDashboardAndRender();
  } catch (error) {
    toast(error.message || "No se pudo iniciar sesion.");
  }
}

function useDemo() {
  state.auth = { token: "demo", docente: { nombre: "Docente", apellido: "EIB", email: "demo@yachayplay.pe" }, demo: true };
  localStorage.setItem(AUTH_KEY, JSON.stringify(state.auth));
  render();
}

function logout() {
  state.auth = null;
  localStorage.removeItem(AUTH_KEY);
  render();
}

async function loadDashboardAndRender() {
  await loadDashboard();
  render();
}

async function loadDashboard() {
  if (!state.auth?.token || state.auth.demo) {
    state.dashboard = demoDashboard();
    state.students = demoStudents;
    return;
  }
  try {
    const data = await api("/progreso/dashboard");
    state.dashboard = data;
    state.students = data.alumnos || [];
  } catch {
    state.dashboard = demoDashboard();
    state.students = demoStudents;
  }
}

async function createStudent(event) {
  event.preventDefault();
  const form = new FormData(event.target);
  const payload = Object.fromEntries(form.entries());
  if (!state.auth?.token || state.auth.demo) {
    const student = { id: `demo-${Date.now()}`, ...payload, grado: Number(payload.grado), progreso_alumnos: [{ nivel_matematica: 1, nivel_lectura: 1, nivel_escritura: 1, puntaje_total: 0, racha_dias: 0, dias_sin_actividad: 0 }] };
    state.students = [student, ...state.students];
    toast("Alumno agregado en modo demo.");
    render();
    return;
  }
  try {
    await api("/alumnos", { method: "POST", body: payload });
    toast("Alumno registrado.");
    await loadDashboardAndRender();
  } catch (error) {
    toast(error.message || "No se pudo crear el alumno.");
  }
}

async function startGame() {
  const type = state.game.type;
  const student = selectedStudent();
  const progress = progressOf(student || {});
  const levelKey = type === "lectura" ? "nivel_lectura" : type === "escritura" ? "nivel_escritura" : "nivel_matematica";
  state.game = {
    ...state.game,
    type,
    level: progress[levelKey] || 1,
    index: 0,
    correct: 0,
    streak: 0,
    startedAt: Date.now(),
    answered: false,
    feedback: "",
    answers: [],
    exercises: await loadExercises(type, student?.id)
  };
  render();
}

async function loadExercises(type, studentId) {
  if (!state.auth?.token || state.auth.demo || studentId?.startsWith("demo-")) {
    return normalizeExercises(demoExercises.filter((item) => item.tipo === type || (type === "escritura" && item.tipo === "lectura")));
  }
  try {
    const data = await api(`/ejercicios/adaptativo/${studentId}?tipo=${encodeURIComponent(type)}`, { auth: false });
    return data.ejercicios?.length ? normalizeExercises(data.ejercicios) : normalizeExercises(demoExercises.filter((item) => item.tipo === type));
  } catch {
    return normalizeExercises(demoExercises.filter((item) => item.tipo === type));
  }
}

function answerQuestion(index) {
  const exercise = currentExercise();
  const answer = exercise.opciones[index];
  const correct = answer?.correcto === true;
  const nextStreak = correct ? state.game.streak + 1 : Math.min(state.game.streak - 1, 0);
  let nextLevel = state.game.level;
  let feedback = correct ? "Allin! Respuesta correcta." : "Intentemos con calma. Mira la pista en quechua y vuelve a practicar.";
  if (nextStreak >= 3) {
    nextLevel = Math.min(5, state.game.level + 1);
    feedback = "Excelente racha. Subimos un nivel.";
  }
  if (nextStreak <= -2) {
    nextLevel = Math.max(1, state.game.level - 1);
    feedback = "Bajamos un poco la dificultad para reforzar.";
  }
  state.game.correct += correct ? 1 : 0;
  state.game.streak = nextStreak >= 3 || nextStreak <= -2 ? 0 : nextStreak;
  state.game.level = nextLevel;
  state.game.answered = true;
  state.game.feedback = feedback;
  state.game.answers.push({
    index,
    ejercicio_id: exercise.id,
    respuesta_dada: answer?.texto_es || "",
    correcta: correct,
    tiempo_ms: Date.now() - state.game.startedAt,
    nivel_en_momento: state.game.level
  });
  render();
}

async function nextQuestion() {
  if (state.game.index >= state.game.exercises.length - 1) {
    await finishSession();
    return;
  }
  state.game.index += 1;
  state.game.answered = false;
  state.game.feedback = "";
  render();
}

async function finishSession() {
  const student = selectedStudent();
  const payload = {
    alumno_id: student?.id,
    tipo: state.game.type,
    nivel_inicio: 1,
    nivel_fin: state.game.level,
    total_preguntas: state.game.answers.length,
    correctas: state.game.correct,
    tiempo_seg: Math.round((Date.now() - state.game.startedAt) / 1000),
    respuestas: state.game.answers,
    offline: !state.online
  };
  if (!state.auth?.token || state.auth.demo || !state.online || student?.id?.startsWith("demo-")) {
    enqueue(payload);
    toast("Sesion guardada localmente.");
  } else {
    try {
      await api("/sesiones", { method: "POST", body: payload, auth: false });
      toast("Sesion guardada en el backend.");
      await loadDashboard();
    } catch {
      enqueue(payload);
      toast("No se pudo enviar. Quedo en cola offline.");
    }
  }
  startGame();
}

async function syncOffline() {
  const pending = queue();
  if (!pending.length) return toast("No hay sesiones pendientes.");
  if (!state.auth?.token || state.auth.demo) return toast("Inicia sesion real para sincronizar con el backend.");
  const grouped = pending.reduce((acc, session) => {
    acc[session.alumno_id] ||= [];
    acc[session.alumno_id].push(session);
    return acc;
  }, {});
  try {
    for (const [alumno_id, sesiones] of Object.entries(grouped)) {
      await api("/sync/offline", { method: "POST", body: { alumno_id, sesiones }, auth: false });
    }
    localStorage.setItem(QUEUE_KEY, "[]");
    toast("Sesiones sincronizadas.");
  } catch (error) {
    toast(error.message || "No se pudo sincronizar.");
  }
  render();
}

async function cacheExercises() {
  try {
    const data = await api("/sync/ejercicios-cache", { auth: false });
    localStorage.setItem("yachayplay_exercises_cache", JSON.stringify(data.ejercicios || []));
    toast(`Paquete offline listo: ${data.total_ejercicios || 0} ejercicios.`);
  } catch {
    toast("No se pudo descargar el paquete. Se mantiene el demo local.");
  }
}

async function generateExercise(event) {
  event.preventDefault();
  const result = document.querySelector("#ai-result");
  const payload = Object.fromEntries(new FormData(event.target).entries());
  result.className = "empty";
  result.textContent = "Generando...";
  try {
    const data = await api("/ia/ejercicio", { method: "POST", body: payload, auth: false });
    data.ejercicio = normalizeExercise(data.ejercicio);
    result.className = "";
    const optionsHtml = data.ejercicio.opciones.map((option) => '<div class="answer ' + (option.correcto ? 'correct' : '') + '" style="cursor:default">' + escapeHTML(option.texto_es || "") + '</div>').join("");
    result.className = "";
    result.innerHTML = '<div class="question"><strong>' + escapeHTML(data.ejercicio.pregunta_es) + '</strong><em>' + escapeHTML(data.ejercicio.pregunta_qu || data.contexto_usado || "") + '</em></div><div class="answer-grid" style="margin-top:14px">' + optionsHtml + '</div><div class="feedback">' + escapeHTML(data.generado_por || "Yachay AI") + '</div>';
  } catch (error) {
    const fallbackExercise = normalizeExercise(demoExercises.find((item) => item.tipo === payload.tipo) || demoExercises[0]);
    const fallbackOptionsHtml = fallbackExercise.opciones.map((option) => '<div class="answer ' + (option.correcto ? 'correct' : '') + '" style="cursor:default">' + escapeHTML(option.texto_es || "") + '</div>').join("");
    result.className = "";
    result.innerHTML = '<div class="question"><strong>' + escapeHTML(fallbackExercise.pregunta_es) + '</strong><em>' + escapeHTML(fallbackExercise.pregunta_qu || "Banco local") + '</em></div><div class="answer-grid" style="margin-top:14px">' + fallbackOptionsHtml + '</div><div class="feedback">' + escapeHTML(error.message || "Banco local") + '</div>';
  }
}

function saveApiBase() {
  state.apiBase = document.querySelector("#api-base").value.trim().replace(/\/$/, "");
  localStorage.setItem(API_BASE_KEY, state.apiBase);
  toast("API guardada.");
}

async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json" };
  if (options.auth !== false && state.auth?.token) headers.Authorization = `Bearer ${state.auth.token}`;
  const response = await fetch(`${state.apiBase}${path}`, {
    method: options.method || "GET",
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Error de conexion con la API.");
  return data;
}

function selectedStudent() {
  return state.students.find((student) => student.id === state.selectedStudentId) || state.students[0];
}

function currentExercise() {
  return state.game.exercises[state.game.index];
}

function filteredStudents() {
  const search = state.filters.search.toLowerCase();
  return state.students.filter((student) => {
    const text = `${student.nombre} ${student.apellido} ${student.grado}`.toLowerCase();
    const status = student.estado_semaforo || (progressOf(student).en_riesgo ? "rojo" : "verde");
    return (!search || text.includes(search)) &&
      (state.filters.grade === "todos" || String(student.grado) === state.filters.grade) &&
      (state.filters.status === "todos" || status === state.filters.status);
  });
}

function updateFilter(key, value) {
  state.filters[key] = value;
  render();
}

function summaryData() {
  return state.dashboard?.resumen || demoDashboard().resumen;
}

function demoDashboard() {
  const risk = demoStudents.filter((student) => progressOf(student).en_riesgo).length;
  return {
    resumen: {
      total_alumnos: demoStudents.length,
      alumnos_activos: demoStudents.length - risk,
      alumnos_en_riesgo: risk,
      nivel_matematica_promedio: 2
    },
    alumnos: demoStudents
  };
}

function alertItems() {
  const risky = state.students.filter((student) => {
    const progress = progressOf(student);
    return progress.en_riesgo || progress.dias_sin_actividad >= 3;
  });
  if (!risky.length) return `<div class="empty">No hay alertas por ahora.</div>`;
  return risky.map((student) => {
    const progress = progressOf(student);
    return `<div class="alert-item"><span class="icon">!</span><div><strong>${escapeHTML(student.nombre)} ${escapeHTML(student.apellido)}</strong><p class="muted">${progress.dias_sin_actividad || 0} dias sin actividad. Reforzar con una sesion corta y contexto familiar.</p></div></div>`;
  }).join("");
}

function progressOf(student) {
  return student?.progreso_alumnos?.[0] || {};
}

function barLine(label, value) {
  return `<div class="bar-line"><span>${label}</span><div class="bar"><i style="width:${Math.max(12, Number(value) * 20)}%"></i></div><b>${value}/5</b></div>`;
}

function option(value, label, selected) {
  return `<option value="${value}" ${String(value) === String(selected) ? "selected" : ""}>${label}</option>`;
}

function statusLabel(status) {
  return { verde: "Activo", amarillo: "Observar", rojo: "Riesgo" }[status] || "Activo";
}

function initials(student) {
  return `${student.nombre?.[0] || ""}${student.apellido?.[0] || ""}`.toUpperCase();
}

function gameTypeButton(type, label) {
  return `<button class="${state.game.type === type ? "active" : ""}" data-game-type="${type}">${label}</button>`;
}

function gameTitle(type) {
  return { matematica: "Aventura de numeros", lectura: "Reto de lectura", escritura: "Palabras del valle" }[type];
}

function normalizeExercises(exercises) {
  return (exercises || []).map(normalizeExercise).filter((exercise) => exercise.opciones.length > 0);
}

function normalizeExercise(exercise) {
  const options = Array.isArray(exercise?.opciones) ? exercise.opciones : [];
  const normalizedOptions = options.map((option) => ({
    ...option,
    texto_es: option?.texto_es || option?.texto_qu || option?.texto || "",
    correcto: option?.correcto === true || option?.correcto === "true"
  }));
  let correctIndex = normalizedOptions.findIndex((option) => option.correcto);
  if (correctIndex === -1) correctIndex = 0;

  return {
    ...exercise,
    opciones: normalizedOptions.map((option, index) => ({
      ...option,
      correcto: index === correctIndex
    }))
  };
}

function queue() {
  return readJSON(QUEUE_KEY, []);
}

function enqueue(session) {
  const pending = queue();
  pending.push({ ...session, jugada_en: new Date().toISOString() });
  localStorage.setItem(QUEUE_KEY, JSON.stringify(pending));
}

function readJSON(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) || fallback;
  } catch {
    return fallback;
  }
}

function toast(message) {
  document.querySelector(".toast")?.remove();
  const element = document.createElement("div");
  element.className = "toast";
  element.textContent = message;
  document.body.appendChild(element);
  setTimeout(() => element.remove(), 3600);
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char]);
}
