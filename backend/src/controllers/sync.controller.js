const { v4: uuidv4 } = require('uuid');
const supabase = require('../../config/supabase');
const { actualizarProgreso } = require('../services/progreso.service');

// POST /api/sync/offline
// El frontend acumula sesiones jugadas offline en IndexedDB
// y las envía aquí cuando recupera conexión
const sincronizarOffline = async (req, res) => {
  try {
    const { sesiones = [], alumno_id } = req.body;

    if (!sesiones.length) {
      return res.json({ mensaje: 'Nada que sincronizar', procesadas: 0 });
    }

    let procesadas = 0;
    const errores = [];

    for (const sesion of sesiones) {
      try {
        const {
          tipo, nivel_inicio, nivel_fin, total_preguntas,
          correctas, tiempo_seg, respuestas = [], jugada_en
        } = sesion;

        const puntaje = Math.round((correctas / Math.max(total_preguntas, 1)) * 100 * nivel_fin);
        const sesionId = uuidv4();

        // Insertar sesión marcada como offline
        const { error: sesionErr } = await supabase
          .from('sesiones')
          .insert({
            id: sesionId,
            alumno_id,
            tipo,
            nivel_inicio: parseInt(nivel_inicio),
            nivel_fin: parseInt(nivel_fin),
            total_preguntas: parseInt(total_preguntas),
            correctas: parseInt(correctas),
            tiempo_seg: parseInt(tiempo_seg),
            puntaje,
            completada: true,
            offline: true,
            sincronizada: true,
            jugada_en: jugada_en || new Date().toISOString(),
            sincronizada_en: new Date().toISOString()
          });

        if (sesionErr) throw sesionErr;

        // Insertar respuestas detalladas
        if (respuestas.length > 0) {
          await supabase.from('respuestas').insert(
            respuestas.map(r => ({
              id: uuidv4(),
              sesion_id: sesionId,
              ejercicio_id: r.ejercicio_id,
              alumno_id,
              respuesta_dada: r.respuesta_dada,
              correcta: r.correcta,
              tiempo_ms: r.tiempo_ms || null,
              nivel_en_momento: r.nivel_en_momento || nivel_inicio
            }))
          );
        }

        // Actualizar progreso
        await actualizarProgreso(alumno_id, { tipo, nivel_fin, correctas, total_preguntas, puntaje });

        procesadas++;

      } catch (err) {
        errores.push({ sesion_tipo: sesion.tipo, error: err.message });
      }
    }

    res.json({
      mensaje: `✅ ${procesadas} de ${sesiones.length} sesiones sincronizadas`,
      procesadas,
      errores
    });

  } catch (err) {
    console.error('Error sincronizarOffline:', err);
    res.status(500).json({ error: 'Error al sincronizar datos offline' });
  }
};

// GET /api/sync/ejercicios-cache
// Devuelve un paquete completo de ejercicios para cachear offline
const ejerciciosParaCache = async (req, res) => {
  try {
    const { data: ejercicios } = await supabase
      .from('ejercicios')
      .select('id, tipo, subtipo, nivel, grado, pregunta_es, pregunta_qu, opciones, respuesta, contexto')
      .eq('activo', true)
      .order('tipo')
      .order('nivel');

    const { data: insignias } = await supabase
      .from('insignias')
      .select('codigo, nombre_es, nombre_qu, icono, descripcion');

    res.json({
      ejercicios: ejercicios || [],
      insignias: insignias || [],
      generado_en: new Date().toISOString(),
      total_ejercicios: ejercicios?.length || 0
    });

  } catch (err) {
    res.status(500).json({ error: 'Error al obtener paquete offline' });
  }
};

module.exports = { sincronizarOffline, ejerciciosParaCache };
