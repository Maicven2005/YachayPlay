const router = require('express').Router();
const { dashboard, progresoAlumno, alertas } = require('../controllers/progreso.controller');
const { verificarToken } = require('../middleware/auth.middleware');

router.use(verificarToken);
router.get('/dashboard',        dashboard);
router.get('/alumno/:alumnoId', progresoAlumno);
router.get('/alertas',          alertas);

module.exports = router;
