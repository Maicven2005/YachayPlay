const router = require('express').Router();
const { registrarDocente, login, perfil } = require('../controllers/auth.controller');
const { verificarToken } = require('../middleware/auth.middleware');
const { body } = require('express-validator');
const rateLimit = require('express-rate-limit');

const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Demasiados intentos. Espera 15 minutos.' }
});

router.post('/registro-docente', [
  body('nombre').notEmpty().withMessage('Nombre requerido'),
  body('apellido').notEmpty().withMessage('Apellido requerido'),
  body('email').isEmail().withMessage('Email inválido'),
  body('password').isLength({ min: 6 }).withMessage('Mínimo 6 caracteres')
], registrarDocente);

router.post('/login', loginLimit, [
  body('email').isEmail(),
  body('password').notEmpty()
], login);

router.get('/perfil', verificarToken, perfil);

module.exports = router;
