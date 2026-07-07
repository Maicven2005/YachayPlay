-- ============================================================
-- YACHAYPLAY — Schema Supabase
-- Ejecutar en: Supabase Dashboard → SQL Editor
-- ============================================================

-- ─── EXTENSIONES ────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── INSTITUCIONES EDUCATIVAS ───────────────────────────────
CREATE TABLE IF NOT EXISTS instituciones (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nombre      TEXT NOT NULL,
  ugel        TEXT NOT NULL,                       -- ej: "UGEL Huánuco"
  distrito    TEXT NOT NULL,
  provincia   TEXT NOT NULL DEFAULT 'Huánuco',
  nivel       TEXT NOT NULL DEFAULT 'primaria',
  tipo        TEXT NOT NULL DEFAULT 'rural',       -- rural | urbano | periurbano
  activo      BOOLEAN DEFAULT true,
  creado_en   TIMESTAMPTZ DEFAULT NOW()
);

-- ─── DOCENTES ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS docentes (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nombre          TEXT NOT NULL,
  apellido        TEXT NOT NULL,
  email           TEXT UNIQUE NOT NULL,
  password_hash   TEXT NOT NULL,
  institucion_id  UUID REFERENCES instituciones(id) ON DELETE SET NULL,
  grado_cargo     TEXT,                            -- "3er grado", "director", etc.
  activo          BOOLEAN DEFAULT true,
  creado_en       TIMESTAMPTZ DEFAULT NOW()
);

-- ─── ALUMNOS ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS alumnos (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nombre          TEXT NOT NULL,
  apellido        TEXT NOT NULL,
  codigo          TEXT UNIQUE,                     -- código de matrícula MINEDU
  grado           INTEGER NOT NULL CHECK (grado BETWEEN 1 AND 6),
  seccion         TEXT DEFAULT 'A',
  lengua_materna  TEXT DEFAULT 'quechua',          -- quechua | español | otro
  docente_id      UUID REFERENCES docentes(id) ON DELETE SET NULL,
  institucion_id  UUID REFERENCES instituciones(id) ON DELETE SET NULL,
  activo          BOOLEAN DEFAULT true,
  creado_en       TIMESTAMPTZ DEFAULT NOW()
);

-- ─── EJERCICIOS (banco de preguntas) ────────────────────────
CREATE TABLE IF NOT EXISTS ejercicios (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tipo          TEXT NOT NULL CHECK (tipo IN ('matematica', 'lectura', 'escritura')),
  subtipo       TEXT,                              -- 'suma','resta','comprension','vocabulario'
  nivel         INTEGER NOT NULL CHECK (nivel BETWEEN 1 AND 5),  -- 1=fácil, 5=difícil
  grado         INTEGER CHECK (grado BETWEEN 1 AND 6),
  pregunta_es   TEXT NOT NULL,                    -- Pregunta en español
  pregunta_qu   TEXT,                             -- Pregunta en quechua
  opciones      JSONB,                            -- [{texto_es, texto_qu, correcto}]
  respuesta     TEXT NOT NULL,
  contexto      TEXT DEFAULT 'huanuco',           -- contexto cultural
  imagen_url    TEXT,
  activo        BOOLEAN DEFAULT true,
  generado_por_ia BOOLEAN DEFAULT false,
  creado_en     TIMESTAMPTZ DEFAULT NOW()
);

-- ─── SESIONES DE JUEGO ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS sesiones (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  alumno_id       UUID NOT NULL REFERENCES alumnos(id) ON DELETE CASCADE,
  tipo            TEXT NOT NULL CHECK (tipo IN ('matematica', 'lectura', 'escritura')),
  nivel_inicio    INTEGER NOT NULL DEFAULT 1,
  nivel_fin       INTEGER NOT NULL DEFAULT 1,
  total_preguntas INTEGER DEFAULT 0,
  correctas       INTEGER DEFAULT 0,
  tiempo_seg      INTEGER DEFAULT 0,              -- duración en segundos
  puntaje         INTEGER DEFAULT 0,
  completada      BOOLEAN DEFAULT false,
  offline         BOOLEAN DEFAULT false,          -- fue jugada sin internet
  sincronizada    BOOLEAN DEFAULT true,
  jugada_en       TIMESTAMPTZ DEFAULT NOW(),
  sincronizada_en TIMESTAMPTZ
);

-- ─── RESPUESTAS DETALLADAS ──────────────────────────────────
CREATE TABLE IF NOT EXISTS respuestas (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sesion_id     UUID NOT NULL REFERENCES sesiones(id) ON DELETE CASCADE,
  ejercicio_id  UUID NOT NULL REFERENCES ejercicios(id),
  alumno_id     UUID NOT NULL REFERENCES alumnos(id) ON DELETE CASCADE,
  respuesta_dada TEXT NOT NULL,
  correcta      BOOLEAN NOT NULL,
  tiempo_ms     INTEGER,                          -- milisegundos en responder
  nivel_en_momento INTEGER,
  creado_en     TIMESTAMPTZ DEFAULT NOW()
);

-- ─── PROGRESO POR ALUMNO (vista agregada) ───────────────────
CREATE TABLE IF NOT EXISTS progreso_alumnos (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  alumno_id           UUID UNIQUE NOT NULL REFERENCES alumnos(id) ON DELETE CASCADE,
  nivel_matematica    INTEGER DEFAULT 1,
  nivel_lectura       INTEGER DEFAULT 1,
  nivel_escritura     INTEGER DEFAULT 1,
  puntaje_total       INTEGER DEFAULT 0,
  insignias           JSONB DEFAULT '[]',          -- ["primera_suma", "lector_estrella"]
  racha_dias          INTEGER DEFAULT 0,
  ultimo_acceso       TIMESTAMPTZ DEFAULT NOW(),
  dias_sin_actividad  INTEGER DEFAULT 0,
  en_riesgo           BOOLEAN DEFAULT false,       -- alerta de rezago
  actualizado_en      TIMESTAMPTZ DEFAULT NOW()
);

-- ─── INSIGNIAS DISPONIBLES ──────────────────────────────────
CREATE TABLE IF NOT EXISTS insignias (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  codigo      TEXT UNIQUE NOT NULL,
  nombre_es   TEXT NOT NULL,
  nombre_qu   TEXT,
  descripcion TEXT,
  icono       TEXT,
  condicion   JSONB NOT NULL                      -- {tipo, umbral} para evaluación
);

-- ─── SINCRONIZACIÓN OFFLINE ─────────────────────────────────
CREATE TABLE IF NOT EXISTS cola_sincronizacion (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  alumno_id   UUID NOT NULL REFERENCES alumnos(id) ON DELETE CASCADE,
  payload     JSONB NOT NULL,                     -- sesión completa serializada
  procesado   BOOLEAN DEFAULT false,
  intentos    INTEGER DEFAULT 0,
  creado_en   TIMESTAMPTZ DEFAULT NOW(),
  procesado_en TIMESTAMPTZ
);

-- ════════════════════════════════════════════════════════
-- DATOS INICIALES
-- ════════════════════════════════════════════════════════

-- Institución de ejemplo (Huánuco)
INSERT INTO instituciones (nombre, ugel, distrito, provincia, tipo) VALUES
('IE N° 32004 San Pedro', 'UGEL Huánuco', 'Huánuco', 'Huánuco', 'urbano'),
('IE N° 32223 Churubamba', 'UGEL Huánuco', 'Churubamba', 'Huánuco', 'rural'),
('IE Multigrado Pillco Marca', 'UGEL Huánuco', 'Pillco Marca', 'Huánuco', 'periurbano')
ON CONFLICT DO NOTHING;

-- Insignias del sistema
INSERT INTO insignias (codigo, nombre_es, nombre_qu, descripcion, icono, condicion) VALUES
('primera_suma',    'Primera Suma',     'Ñawpaq Yapay',  'Completaste tu primera suma', '⭐', '{"tipo":"matematica","correctas":1}'),
('racha_3',         'Racha de 3 días',  'Kimsa Punchaw',  '3 días seguidos jugando', '🔥', '{"tipo":"racha","dias":3}'),
('lector_estrella', 'Lector Estrella',  'Qillqa Qhari',  '10 lecturas completadas', '📚', '{"tipo":"lectura","completadas":10}'),
('nivel_3_mate',    'Matemático',       'Yupaq Yachaq',  'Alcanzaste nivel 3 en matemáticas', '🧮', '{"tipo":"matematica","nivel":3}'),
('sin_errores',     'Perfecto',         'Allin',         'Sesión sin errores', '💎', '{"tipo":"sesion","errores":0}')
ON CONFLICT DO NOTHING;

-- ════════════════════════════════════════════════════════
-- EJERCICIOS DE MATEMÁTICAS (niveles 1-3)
-- ════════════════════════════════════════════════════════
INSERT INTO ejercicios (tipo, subtipo, nivel, grado, pregunta_es, pregunta_qu, opciones, respuesta, contexto) VALUES

-- Nivel 1 — Sumas simples con contexto Huánuco
('matematica','suma',1,1,
 'En el Mercado Modelo de Huánuco, Ana tiene 3 papas y compra 2 más. ¿Cuántas papas tiene?',
 'Huánuco llaqtapi Anap 3 papan kan, 2 aswan rantin. ¿Mayk''a papan kan kunan?',
 '[{"texto_es":"4","correcto":false},{"texto_es":"5","correcto":true},{"texto_es":"6","correcto":false},{"texto_es":"3","correcto":false}]',
 '5', 'huanuco'),

('matematica','suma',1,1,
 'En el río Huallaga hay 4 peces. Llegan 3 más. ¿Cuántos peces hay en total?',
 'Huallaga mayu ukupi 4 challwan kan. 3 aswan chayamun. ¿Mayk''a challwa kan tukuynimpi?',
 '[{"texto_es":"6","correcto":false},{"texto_es":"8","correcto":false},{"texto_es":"7","correcto":true},{"texto_es":"5","correcto":false}]',
 '7', 'huanuco'),

('matematica','suma',1,2,
 'Un agricultor de Churubamba cosechó 12 mazorcas de maíz por la mañana y 8 por la tarde. ¿Cuántas cosechó en total?',
 'Churubamba llaqtapi huk chakrakamayoq 12 sarasta inti llojsimuqtin pallarin, 8 astawanmi tutayaqtin. ¿Mayk''a sara pallarirqan tukuynimpi?',
 '[{"texto_es":"18","correcto":false},{"texto_es":"20","correcto":true},{"texto_es":"22","correcto":false},{"texto_es":"19","correcto":false}]',
 '20', 'huanuco'),

-- Nivel 2 — Restas
('matematica','resta',2,2,
 'En la feria de Huánuco había 15 cuyes. Se vendieron 6. ¿Cuántos cuyes quedan?',
 'Huánuco llaqtapi 15 kuy karqan. 6 rantikorqan. ¿Mayk''a kuy qhipan?',
 '[{"texto_es":"8","correcto":false},{"texto_es":"10","correcto":false},{"texto_es":"9","correcto":true},{"texto_es":"11","correcto":false}]',
 '9', 'huanuco'),

('matematica','resta',2,3,
 'La Kotosh tiene 30 visitantes. Se van 13. ¿Cuántos quedan visitando?',
 'Kotosh wasipi 30 puriqquna kan. 13 ripun. ¿Mayk''a qhipan watukuqpi?',
 '[{"texto_es":"16","correcto":false},{"texto_es":"18","correcto":false},{"texto_es":"17","correcto":true},{"texto_es":"15","correcto":false}]',
 '17', 'huanuco'),

-- Nivel 3 — Multiplicación
('matematica','multiplicacion',3,3,
 'Una familia de Pillco Marca tiene 4 gallinas. Cada una pone 3 huevos por semana. ¿Cuántos huevos juntan en una semana?',
 'Pillco Markapin huk familiap 4 wallpan kan. Sapa hukniyoq 3 rurunta sapa simanapin churan. ¿Mayk''a rurun huñunankun huk simanapin?',
 '[{"texto_es":"10","correcto":false},{"texto_es":"14","correcto":false},{"texto_es":"12","correcto":true},{"texto_es":"16","correcto":false}]',
 '12', 'huanuco'),

('matematica','multiplicacion',3,4,
 'En el colegio de Churubamba hay 5 aulas. Cada aula tiene 6 ventanas. ¿Cuántas ventanas hay en total?',
 'Churubamba yachay wasipi 5 hatun kurku kan. Sapa kurkupi 6 tiqllana kan. ¿Mayk''a tiqllana kan tukuynimpi?',
 '[{"texto_es":"28","correcto":false},{"texto_es":"32","correcto":false},{"texto_es":"30","correcto":true},{"texto_es":"25","correcto":false}]',
 '30', 'huanuco')

ON CONFLICT DO NOTHING;

-- ════════════════════════════════════════════════════════
-- EJERCICIOS DE LECTURA / QUECHUA (niveles 1-3)
-- ════════════════════════════════════════════════════════
INSERT INTO ejercicios (tipo, subtipo, nivel, grado, pregunta_es, pregunta_qu, opciones, respuesta, contexto) VALUES

('lectura','vocabulario',1,1,
 '¿Qué significa "YACHAY" en quechua?',
 '"YACHAY" rimaypichu imatam niyta munan?',
 '[{"texto_es":"Jugar","texto_qu":"Pukllay","correcto":false},{"texto_es":"Aprender / Conocimiento","texto_qu":"Yachay","correcto":true},{"texto_es":"Comer","texto_qu":"Mikhuy","correcto":false},{"texto_es":"Correr","texto_qu":"Phaway","correcto":false}]',
 'Aprender / Conocimiento', 'huanuco'),

('lectura','vocabulario',1,1,
 '¿Cómo se dice "río" en quechua?',
 '"Mayu" rimaypichu imatam español simípi niyta munan?',
 '[{"texto_es":"Cerro","texto_qu":"Urqu","correcto":false},{"texto_es":"Río","texto_qu":"Mayu","correcto":true},{"texto_es":"Sol","texto_qu":"Inti","correcto":false},{"texto_es":"Casa","texto_qu":"Wasi","correcto":false}]',
 'Río', 'huanuco'),

('lectura','vocabulario',1,2,
 '¿Qué significa "ALLINTA" en quechua?',
 '"ALLINTA" niyta munan...',
 '[{"texto_es":"Mal / Feo","texto_qu":"Mana allin","correcto":false},{"texto_es":"Bien / Bueno","texto_qu":"Allinta","correcto":true},{"texto_es":"Rápido","texto_qu":"Usqhayta","correcto":false},{"texto_es":"Grande","texto_qu":"Hatun","correcto":false}]',
 'Bien / Bueno', 'huanuco'),

('lectura','comprension',2,2,
 'Lee el texto: "Paqarin, Mario Kotoshman rin. Chaypin achka runakunata qhawan." ¿A dónde va Mario?',
 '"Paqarin, Mario Kotoshman rin." — Maypitam Mario rin?',
 '[{"texto_es":"Al río","texto_qu":"Mayuman","correcto":false},{"texto_es":"A Kotosh","texto_qu":"Kotoshman","correcto":true},{"texto_es":"Al mercado","texto_qu":"Qhatum wasiman","correcto":false},{"texto_es":"A su casa","texto_qu":"Wasinkuman","correcto":false}]',
 'A Kotosh', 'huanuco'),

('lectura','comprension',2,3,
 'En quechua: "Inti llojsimuqtin, chakrakamayoqkuna llank''anku." ¿Cuándo trabajan los agricultores?',
 '"Inti llojsimuqtin, chakrakamayoqkuna llank''anku." — Imaynatan yachanchik chakrakamayoqkuna llank''anku?',
 '[{"texto_es":"De noche","texto_qu":"Tutapi","correcto":false},{"texto_es":"Al amanecer / cuando sale el sol","texto_qu":"Inti llojsimuqtin","correcto":true},{"texto_es":"Al mediodía","texto_qu":"Chaupi punchaw","correcto":false},{"texto_es":"En la tarde","texto_qu":"Tutayaqtin","correcto":false}]',
 'Al amanecer / cuando sale el sol', 'huanuco'),

('lectura','vocabulario',3,3,
 '¿Cómo se dice "escuela" en quechua?',
 '"Yachay wasi" español simípichu imatam nin?',
 '[{"texto_es":"Casa grande","texto_qu":"Hatun wasi","correcto":false},{"texto_es":"Escuela","texto_qu":"Yachay wasi","correcto":true},{"texto_es":"Hospital","texto_qu":"Hampiy wasi","correcto":false},{"texto_es":"Iglesia","texto_qu":"Diospaq wasi","correcto":false}]',
 'Escuela', 'huanuco')

ON CONFLICT DO NOTHING;

-- ════════════════════════════════════════════════════════
-- ÍNDICES para performance
-- ════════════════════════════════════════════════════════
CREATE INDEX IF NOT EXISTS idx_alumnos_docente ON alumnos(docente_id);
CREATE INDEX IF NOT EXISTS idx_alumnos_institucion ON alumnos(institucion_id);
CREATE INDEX IF NOT EXISTS idx_sesiones_alumno ON sesiones(alumno_id);
CREATE INDEX IF NOT EXISTS idx_sesiones_tipo ON sesiones(tipo);
CREATE INDEX IF NOT EXISTS idx_respuestas_sesion ON respuestas(sesion_id);
CREATE INDEX IF NOT EXISTS idx_respuestas_alumno ON respuestas(alumno_id);
CREATE INDEX IF NOT EXISTS idx_ejercicios_tipo_nivel ON ejercicios(tipo, nivel);
CREATE INDEX IF NOT EXISTS idx_progreso_alumno ON progreso_alumnos(alumno_id);
CREATE INDEX IF NOT EXISTS idx_progreso_riesgo ON progreso_alumnos(en_riesgo);
