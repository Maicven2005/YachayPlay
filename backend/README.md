# 🎮 YachayPlay — Backend API

**Plataforma educativa bilingüe (Quechua–Español) para niños rurales de Huánuco**  
ESWeek 2026 · UNHEVAL · Ingeniería de Sistemas

---

## 🚀 Setup local

### 1. Clonar e instalar
```bash
git clone https://github.com/tu-usuario/yachayplay-backend
cd yachayplay-backend
npm install
```

### 2. Variables de entorno
```bash
cp .env.example .env
# Editar .env con tus credenciales de Supabase
```

### 3. Configurar base de datos
Ir a **Supabase Dashboard → SQL Editor** y ejecutar el contenido de:
```
config/schema.sql
```

### 4. Iniciar servidor
```bash
npm run dev      # desarrollo (nodemon)
npm start        # producción
```

---

## 📡 Endpoints principales

| Método | Ruta | Descripción | Auth |
|--------|------|-------------|------|
| POST | `/api/auth/registro-docente` | Registrar docente | ❌ |
| POST | `/api/auth/login` | Login docente | ❌ |
| GET  | `/api/auth/perfil` | Perfil del docente | ✅ |
| GET  | `/api/alumnos` | Listar alumnos | ✅ |
| POST | `/api/alumnos` | Crear alumno | ✅ |
| GET  | `/api/alumnos/:id` | Detalle alumno | ✅ |
| GET  | `/api/ejercicios?tipo=matematica&nivel=1` | Ejercicios del banco | ❌ |
| GET  | `/api/ejercicios/adaptativo/:alumnoId` | Ejercicios adaptativos (Yachay AI) | ❌ |
| POST | `/api/sesiones` | Guardar sesión de juego | ❌ |
| GET  | `/api/sesiones/alumno/:id` | Historial de sesiones | ❌ |
| GET  | `/api/progreso/dashboard` | Dashboard del docente | ✅ |
| GET  | `/api/progreso/alumno/:id` | Progreso detallado | ✅ |
| GET  | `/api/progreso/alertas` | Alumnos en riesgo 🔴 | ✅ |
| POST | `/api/sync/offline` | Sincronizar sesiones offline | ❌ |
| GET  | `/api/sync/ejercicios-cache` | Paquete para cachear offline | ❌ |
| POST | `/api/ia/ejercicio` | Generar ejercicio con Claude AI | ❌ |
| POST | `/api/ia/recomendacion` | Recomendación pedagógica | ✅ |

---

## 🧠 Yachay AI — Motor Adaptativo

El sistema usa reglas pedagógicas basadas en la Zona de Desarrollo Próximo (ZDP):

- **Sube de nivel** si el alumno acierta ≥ 80% en ≥ 3 preguntas
- **Baja de nivel** si el alumno acierta ≤ 40% en ≥ 3 preguntas
- **Marca en riesgo** si el alumno lleva ≥ 5 días sin actividad
- **Otorga insignias** automáticamente según logros

---

## 🗄️ Estructura de la base de datos

```
instituciones     → IE rurales de Huánuco
docentes          → Cuentas de docentes
alumnos           → Estudiantes de primaria
ejercicios        → Banco de preguntas (quechua + español)
sesiones          → Partidas jugadas (online u offline)
respuestas        → Detalle de cada respuesta dada
progreso_alumnos  → Nivel actual + insignias + racha
insignias         → Catálogo de logros
cola_sincronizacion → Buffer para sync offline
```

---

## 🌐 Despliegue en Railway

1. Crear proyecto en [railway.app](https://railway.app)
2. Conectar repositorio GitHub
3. Agregar variables de entorno del `.env.example`
4. Railway detecta `railway.json` automáticamente

**URL del backend en Railway:**  
`https://yachayplay-backend.up.railway.app`

---

## 📦 Stack

- **Runtime:** Node.js 22
- **Framework:** Express 4
- **Base de datos:** Supabase (PostgreSQL)
- **Auth:** JWT + bcryptjs
- **IA:** Claude API (Anthropic) / OpenAI
- **Deploy:** Railway
