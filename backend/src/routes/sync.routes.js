const router = require('express').Router();
const { sincronizarOffline, ejerciciosParaCache } = require('../controllers/sync.controller');

router.post('/offline',         sincronizarOffline);
router.get('/ejercicios-cache', ejerciciosParaCache);

module.exports = router;
