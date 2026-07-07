const router = require('express').Router();
const { obtenerEjercicios, obtenerEjerciciosAdaptativos } = require('../controllers/ejercicios.controller');

router.get('/', obtenerEjercicios);
router.get('/adaptativo/:alumnoId', obtenerEjerciciosAdaptativos);

module.exports = router;
