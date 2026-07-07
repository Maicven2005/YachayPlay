require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const helmet  = require('helmet');
const morgan  = require('morgan');
const rateLimit = require('express-rate-limit');

const authRoutes     = require('./routes/auth.routes');
const alumnoRoutes   = require('./routes/alumnos.routes');
const ejercicioRoutes = require('./routes/ejercicios.routes');
const sesionRoutes   = require('./routes/sesiones.routes');
const progresoRoutes = require('./routes/progreso.routes');
const syncRoutes     = require('./routes/sync.routes');
const iaRoutes       = require('./routes/ia.routes');

const app  = express();
const PORT = process.env.PORT || 3000;

// ─── Seguridad y middlewares base ───────────────────────
app.use(helmet());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// ─── CORS ───────────────────────────────────────────────
app.use(cors({
  origin: [
    process.env.FRONTEND_URL || 'http://localhost:5173',
    'http://localhost:3001',
    /\.vercel\.app$/                  // cualquier deploy de Vercel
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
}));

// ─── Rate limiting general ──────────────────────────────
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,          // 15 minutos
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas solicitudes. Intenta más tarde.' }
});
app.use('/api/', limiter);

// ─── Rutas ──────────────────────────────────────────────
app.use('/api/auth',       authRoutes);
app.use('/api/alumnos',    alumnoRoutes);
app.use('/api/ejercicios', ejercicioRoutes);
app.use('/api/sesiones',   sesionRoutes);
app.use('/api/progreso',   progresoRoutes);
app.use('/api/sync',       syncRoutes);
app.use('/api/ia',         iaRoutes);

// ─── Health check ───────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    project: 'YachayPlay API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    env: process.env.NODE_ENV
  });
});

// ─── Ruta raíz ─────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    message: '🎮 YachayPlay API — Aprender desde nuestras raíces',
    docs: '/health',
    endpoints: [
      'POST /api/auth/registro-docente',
      'POST /api/auth/login',
      'GET  /api/alumnos',
      'POST /api/alumnos',
      'GET  /api/ejercicios?tipo=matematica&nivel=1',
      'POST /api/sesiones',
      'GET  /api/progreso/:alumnoId',
      'POST /api/sync/offline',
      'POST /api/ia/ejercicio'
    ]
  });
});

// ─── Manejo global de errores ───────────────────────────
app.use((err, req, res, next) => {
  console.error('❌ Error:', err.message);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({
    error: err.message || 'Error interno del servidor',
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack })
  });
});

// ─── 404 ────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.path}` });
});

// ─── Iniciar servidor ───────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🎮 YachayPlay API corriendo en http://localhost:${PORT}`);
  console.log(`📚 Ambiente: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🌿 Listo para servir a Huánuco\n`);
});

module.exports = app;
