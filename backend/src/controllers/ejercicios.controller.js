const supabase = require('../../config/supabase');

// GET /api/ejercicios?tipo=matematica&nivel=1&grado=2&cantidad=5
const obtenerEjercicios = async (req, res) => {
  try {
    const { tipo = 'matematica', nivel = 1, grado, cantidad = 5 } = req.query;

    let query = supabase
      .from('ejercicios')
      .select('id, tipo, subtipo, nivel, grado, pregunta_es, pregunta_qu, opciones, contexto, imagen_url')
      .eq('tipo', tipo)
      .eq('nivel', parseInt(nivel))
      .eq('activo', true);

    if (grado) query = query.eq('grado', parseInt(grado));

    const { data: ejercicios, error } = await query;
    if (error) throw error;

    // Mezclar y limitar para no dar siempre los mismos
    const mezclados = ejercicios
      .sort(() => Math.random() - 0.5)
      .slice(0, parseInt(cantidad));

    res.json({ ejercicios: mezclados, total: mezclados.length });

  } catch (err) {
    console.error('Error obtenerEjercicios:', err);
    res.status(500).json({ error: 'Error al obtener ejercicios' });
  }
};

// GET /api/ejercicios/adaptativo/:alumnoId
// Devuelve ejercicios según el nivel actual del alumno (Yachay AI básico)
const obtenerEjerciciosAdaptativos = async (req, res) => {
  try {
    const { alumnoId } = req.params;
    const { tipo = 'matematica' } = req.query;

    // Obtener nivel actual del alumno
    const { data: progreso } = await supabase
      .from('progreso_alumnos')
      .select('nivel_matematica, nivel_lectura, nivel_escritura')
      .eq('alumno_id', alumnoId)
      .single();

    const nivelMap = {
      matematica: progreso?.nivel_matematica || 1,
      lectura:    progreso?.nivel_lectura    || 1,
      escritura:  progreso?.nivel_escritura  || 1
    };

    const nivelActual = nivelMap[tipo];

    // Obtener ejercicios del nivel actual + algunos del nivel anterior para refuerzo
    const { data: ejercicios } = await supabase
      .from('ejercicios')
      .select('id, tipo, subtipo, nivel, grado, pregunta_es, pregunta_qu, opciones, contexto')
      .eq('tipo', tipo)
      .in('nivel', [Math.max(1, nivelActual - 1), nivelActual])
      .eq('activo', true);

    const mezclados = (ejercicios || [])
      .sort(() => Math.random() - 0.5)
      .slice(0, 6);

    res.json({
      ejercicios: mezclados,
      nivel_actual: nivelActual,
      alumno_id: alumnoId
    });

  } catch (err) {
    res.status(500).json({ error: 'Error al obtener ejercicios adaptativos' });
  }
};

module.exports = { obtenerEjercicios, obtenerEjerciciosAdaptativos };
