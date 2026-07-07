const router = require('express').Router();
const { generarEjercicio, recomendacionDocente } = require('../controllers/ia.controller');
const { verificarToken } = require('../middleware/auth.middleware');

router.post('/ejercicio',     generarEjercicio);
router.post('/recomendacion', verificarToken, recomendacionDocente);

module.exports = router;
