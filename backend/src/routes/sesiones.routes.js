const router = require('express').Router();
const { guardarSesion, historialAlumno } = require('../controllers/sesiones.controller');

router.post('/', guardarSesion);
router.get('/alumno/:alumnoId', historialAlumno);

module.exports = router;
