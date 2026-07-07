const router = require('express').Router();
const { listarAlumnos, crearAlumno, obtenerAlumno, actualizarAlumno, eliminarAlumno } = require('../controllers/alumnos.controller');
const { verificarToken } = require('../middleware/auth.middleware');

router.use(verificarToken);
router.get('/',       listarAlumnos);
router.post('/',      crearAlumno);
router.get('/:id',    obtenerAlumno);
router.put('/:id',    actualizarAlumno);
router.delete('/:id', eliminarAlumno);

module.exports = router;
