const { v4: uuidv4 } = require('uuid');
const supabase = require('../../config/supabase');
const { actualizarProgreso } = require('../services/progreso.service');

// POST /api/sesiones — Guardar sesión completada
const guardarSesion = async (req, res) => {
  try {
    const {
      alumno_id, tipo, nivel_inicio, nivel_fin,
      total_preguntas, correctas, tiempo_seg,
      respuestas = [], offline = false
    } = req.body;

    const puntaje = Math.round((correctas / Math.max(total_preguntas, 1)) * 100 * nivel_fin);

    // Guardar sesión
    const sesionId = uuidv4();
    const { data: sesion, error: sesionError } = await supabase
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
        offline,
        sincronizada: true
      })
      .select()
      .single();

    if (sesionError) throw sesionError;

    // Guardar respuestas detalladas
    if (respuestas.length > 0) {
      const respuestasInsert = respuestas.map(r => ({
        id: uuidv4(),
        sesion_id: sesionId,
        ejercicio_id: r.ejercicio_id,
        alumno_id,
        respuesta_dada: r.respuesta_dada,
        correcta: r.correcta,
        tiempo_ms: r.tiempo_ms || null,
        nivel_en_momento: r.nivel_en_momento || nivel_inicio
      }));

      await supabase.from('respuestas').insert(respuestasInsert);
    }

    // Actualizar progreso del alumno (Yachay AI)
    const progresoActualizado = await actualizarProgreso(alumno_id, {
      tipo, nivel_fin, correctas, total_preguntas, puntaje
    });

    res.status(201).json({
      mensaje: 'Sesión guardada correctamente',
      sesion,
      progreso: progresoActualizado
    });

  } catch (err) {
    console.error('Error guardarSesion:', err);
    res.status(500).json({ error: 'Error al guardar la sesión' });
  }
};

// GET /api/sesiones/alumno/:alumnoId — Historial de sesiones
const historialAlumno = async (req, res) => {
  try {
    const { alumnoId } = req.params;
    const { tipo, limit = 10 } = req.query;

    let query = supabase
      .from('sesiones')
      .select('id, tipo, nivel_inicio, nivel_fin, correctas, total_preguntas, puntaje, tiempo_seg, jugada_en, offline')
      .eq('alumno_id', alumnoId)
      .eq('completada', true)
      .order('jugada_en', { ascending: false })
      .limit(parseInt(limit));

    if (tipo) query = query.eq('tipo', tipo);

    const { data: sesiones, error } = await query;
    if (error) throw error;

    res.json({ sesiones: sesiones || [], total: sesiones?.length || 0 });

  } catch (err) {
    res.status(500).json({ error: 'Error al obtener historial' });
  }
};

module.exports = { guardarSesion, historialAlumno };
