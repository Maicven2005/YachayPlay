const supabase = require('../../config/supabase');
const { detectarAlumnosEnRiesgo } = require('../services/progreso.service');

// GET /api/progreso/dashboard — Vista general del docente
const dashboard = async (req, res) => {
  try {
    const docenteId = req.docente.id;

    // Detectar alumnos en riesgo antes de responder
    await detectarAlumnosEnRiesgo(docenteId);

    // Alumnos con su progreso
    const { data: alumnos, error } = await supabase
      .from('alumnos')
      .select(`
        id, nombre, apellido, grado, seccion, lengua_materna,
        progreso_alumnos (
          nivel_matematica, nivel_lectura, nivel_escritura,
          puntaje_total, racha_dias, en_riesgo,
          dias_sin_actividad, ultimo_acceso, insignias
        )
      `)
      .eq('docente_id', docenteId)
      .eq('activo', true)
      .order('grado')
      .order('apellido');

    if (error) throw error;

    // Estadísticas generales
    const total = alumnos.length;
    const enRiesgo = alumnos.filter(a => a.progreso_alumnos?.[0]?.en_riesgo).length;
    const activos = alumnos.filter(a => {
      const dias = a.progreso_alumnos?.[0]?.dias_sin_actividad || 99;
      return dias < 5;
    }).length;

    // Promedios de nivel
    const nivelMatePromedio = promedio(alumnos.map(a => a.progreso_alumnos?.[0]?.nivel_matematica || 1));
    const nivelLectPromedio = promedio(alumnos.map(a => a.progreso_alumnos?.[0]?.nivel_lectura    || 1));

    // Agregar estado semáforo a cada alumno
    const alumnosConSemaforo = alumnos.map(a => {
      const prog = a.progreso_alumnos?.[0] || {};
      let estado = 'verde';
      if (prog.en_riesgo) estado = 'rojo';
      else if (prog.dias_sin_actividad >= 3) estado = 'amarillo';

      return { ...a, estado_semaforo: estado };
    });

    res.json({
      resumen: {
        total_alumnos: total,
        alumnos_activos: activos,
        alumnos_en_riesgo: enRiesgo,
        nivel_matematica_promedio: nivelMatePromedio,
        nivel_lectura_promedio: nivelLectPromedio
      },
      alumnos: alumnosConSemaforo
    });

  } catch (err) {
    console.error('Error dashboard:', err);
    res.status(500).json({ error: 'Error al cargar el dashboard' });
  }
};

// GET /api/progreso/alumno/:alumnoId — Progreso detallado
const progresoAlumno = async (req, res) => {
  try {
    const { alumnoId } = req.params;

    const { data: progreso } = await supabase
      .from('progreso_alumnos')
      .select('*')
      .eq('alumno_id', alumnoId)
      .single();

    // Evolución de nivel en las últimas 10 sesiones
    const { data: sesiones } = await supabase
      .from('sesiones')
      .select('tipo, nivel_fin, puntaje, correctas, total_preguntas, jugada_en')
      .eq('alumno_id', alumnoId)
      .eq('completada', true)
      .order('jugada_en', { ascending: false })
      .limit(10);

    // Insignias obtenidas
    const insigniasObtenidas = progreso?.insignias || [];
    let insigniasDetalle = [];
    if (insigniasObtenidas.length > 0) {
      const { data: ins } = await supabase
        .from('insignias')
        .select('codigo, nombre_es, nombre_qu, icono, descripcion')
        .in('codigo', insigniasObtenidas);
      insigniasDetalle = ins || [];
    }

    res.json({
      progreso,
      sesiones_recientes: sesiones || [],
      insignias: insigniasDetalle
    });

  } catch (err) {
    res.status(500).json({ error: 'Error al obtener progreso' });
  }
};

// GET /api/progreso/alertas — Solo alumnos en riesgo del docente
const alertas = async (req, res) => {
  try {
    await detectarAlumnosEnRiesgo(req.docente.id);

    const { data: alumnos } = await supabase
      .from('alumnos')
      .select(`
        id, nombre, apellido, grado,
        progreso_alumnos ( dias_sin_actividad, nivel_matematica, nivel_lectura, ultimo_acceso )
      `)
      .eq('docente_id', req.docente.id)
      .eq('activo', true);

    const enRiesgo = (alumnos || []).filter(a => {
      const dias = a.progreso_alumnos?.[0]?.dias_sin_actividad || 0;
      return dias >= 5;
    }).map(a => ({
      ...a,
      dias_inactivo: a.progreso_alumnos?.[0]?.dias_sin_actividad,
      recomendacion: generarRecomendacion(a)
    }));

    res.json({ alertas: enRiesgo, total: enRiesgo.length });

  } catch (err) {
    res.status(500).json({ error: 'Error al obtener alertas' });
  }
};

// Generar recomendación de intervención (Yachay AI)
const generarRecomendacion = (alumno) => {
  const dias = alumno.progreso_alumnos?.[0]?.dias_sin_actividad || 0;
  const nivelMate = alumno.progreso_alumnos?.[0]?.nivel_matematica || 1;
  const nivelLect = alumno.progreso_alumnos?.[0]?.nivel_lectura    || 1;

  if (dias >= 14) return `⛔ ${alumno.nombre} lleva ${dias} días sin actividad. Visita domiciliaria recomendada.`;
  if (dias >= 7)  return `🔴 ${alumno.nombre} lleva ${dias} días sin jugar. Hablar con los padres.`;
  if (nivelMate === 1 && nivelLect === 1) return `🟡 ${alumno.nombre} está en nivel inicial. Sesión de refuerzo presencial.`;
  return `🟡 ${alumno.nombre} lleva ${dias} días sin actividad. Enviar recordatorio.`;
};

const promedio = (arr) => {
  if (!arr.length) return 0;
  return Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10;
};

module.exports = { dashboard, progresoAlumno, alertas };
