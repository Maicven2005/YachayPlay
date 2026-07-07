const { v4: uuidv4 } = require('uuid');
const supabase = require('../../config/supabase');

// ════════════════════════════════════════════════════════
// YACHAY AI — Motor de adaptación de dificultad
// Reglas pedagógicas basadas en la Zona de Desarrollo
// Próximo (ZDP) de Vygotsky
// ════════════════════════════════════════════════════════

const REGLAS_ADAPTACION = {
  subir_nivel: {
    min_correctas_pct: 80,    // ≥ 80% correctas → subir nivel
    min_preguntas: 3
  },
  bajar_nivel: {
    max_correctas_pct: 40,    // ≤ 40% correctas → bajar nivel
    min_preguntas: 3
  },
  nivel_max: 5,
  nivel_min: 1,
  dias_inactividad_alerta: 5  // días sin jugar → en_riesgo = true
};

// Actualizar progreso después de cada sesión
const actualizarProgreso = async (alumnoId, sesionData) => {
  try {
    const { tipo, nivel_fin, correctas, total_preguntas, puntaje } = sesionData;

    // Obtener progreso actual
    let { data: progreso } = await supabase
      .from('progreso_alumnos')
      .select('*')
      .eq('alumno_id', alumnoId)
      .single();

    if (!progreso) {
      // Crear progreso si no existe
      const nuevoId = uuidv4();
      await supabase.from('progreso_alumnos').insert({
        id: nuevoId, alumno_id: alumnoId,
        nivel_matematica: 1, nivel_lectura: 1, nivel_escritura: 1,
        puntaje_total: 0, insignias: [], racha_dias: 0, dias_sin_actividad: 0
      });
      progreso = { nivel_matematica: 1, nivel_lectura: 1, nivel_escritura: 1, puntaje_total: 0, insignias: [], racha_dias: 0 };
    }

    // Calcular porcentaje de aciertos
    const pct = total_preguntas > 0 ? (correctas / total_preguntas) * 100 : 0;

    // Determinar nuevo nivel según Yachay AI
    const campoNivel = {
      matematica: 'nivel_matematica',
      lectura:    'nivel_lectura',
      escritura:  'nivel_escritura'
    }[tipo];

    let nivelActual = progreso[campoNivel] || 1;
    let nivelNuevo  = nivelActual;

    if (total_preguntas >= REGLAS_ADAPTACION.subir_nivel.min_preguntas) {
      if (pct >= REGLAS_ADAPTACION.subir_nivel.min_correctas_pct) {
        nivelNuevo = Math.min(nivelActual + 1, REGLAS_ADAPTACION.nivel_max);
      } else if (pct <= REGLAS_ADAPTACION.bajar_nivel.max_correctas_pct) {
        nivelNuevo = Math.max(nivelActual - 1, REGLAS_ADAPTACION.nivel_min);
      }
    }

    // Actualizar racha de días
    const hoy = new Date().toDateString();
    const ultimoAcceso = progreso.ultimo_acceso
      ? new Date(progreso.ultimo_acceso).toDateString()
      : null;

    let rachaActual = progreso.racha_dias || 0;
    if (ultimoAcceso !== hoy) {
      const ayer = new Date();
      ayer.setDate(ayer.getDate() - 1);
      rachaActual = ultimoAcceso === ayer.toDateString()
        ? rachaActual + 1   // jugó ayer → racha continúa
        : 1;                // no jugó ayer → racha reinicia
    }

    // Verificar insignias nuevas
    const insigniasActuales = progreso.insignias || [];
    const insigniasNuevas = await verificarInsignias(alumnoId, {
      tipo, correctas, total_preguntas, nivelNuevo, racha: rachaActual,
      insigniasActuales
    });

    const todasInsignias = [...new Set([...insigniasActuales, ...insigniasNuevas])];

    // Guardar actualización
    const update = {
      [campoNivel]: nivelNuevo,
      puntaje_total: (progreso.puntaje_total || 0) + puntaje,
      racha_dias: rachaActual,
      ultimo_acceso: new Date().toISOString(),
      dias_sin_actividad: 0,
      en_riesgo: false,
      insignias: todasInsignias,
      actualizado_en: new Date().toISOString()
    };

    await supabase
      .from('progreso_alumnos')
      .update(update)
      .eq('alumno_id', alumnoId);

    return {
      nivel_anterior: nivelActual,
      nivel_nuevo: nivelNuevo,
      subio_nivel: nivelNuevo > nivelActual,
      bajo_nivel: nivelNuevo < nivelActual,
      racha_dias: rachaActual,
      puntaje_sesion: puntaje,
      insignias_nuevas: insigniasNuevas,
      porcentaje_aciertos: Math.round(pct)
    };

  } catch (err) {
    console.error('Error actualizarProgreso:', err);
    return null;
  }
};

// Verificar qué insignias se ganaron en esta sesión
const verificarInsignias = async (alumnoId, datos) => {
  const { tipo, correctas, total_preguntas, nivelNuevo, racha, insigniasActuales } = datos;
  const nuevas = [];

  const pct = total_preguntas > 0 ? (correctas / total_preguntas) * 100 : 0;

  // primera_suma — primera respuesta correcta en matemática
  if (tipo === 'matematica' && correctas >= 1 && !insigniasActuales.includes('primera_suma')) {
    nuevas.push('primera_suma');
  }

  // sin_errores — sesión perfecta
  if (pct === 100 && total_preguntas >= 3 && !insigniasActuales.includes('sin_errores')) {
    nuevas.push('sin_errores');
  }

  // racha_3 — 3 días seguidos
  if (racha >= 3 && !insigniasActuales.includes('racha_3')) {
    nuevas.push('racha_3');
  }

  // nivel_3_mate — alcanzar nivel 3 en matemáticas
  if (tipo === 'matematica' && nivelNuevo >= 3 && !insigniasActuales.includes('nivel_3_mate')) {
    nuevas.push('nivel_3_mate');
  }

  // lector_estrella — contar sesiones de lectura completadas
  if (tipo === 'lectura' && !insigniasActuales.includes('lector_estrella')) {
    const { count } = await supabase
      .from('sesiones')
      .select('id', { count: 'exact' })
      .eq('alumno_id', alumnoId)
      .eq('tipo', 'lectura')
      .eq('completada', true);

    if (count >= 10) nuevas.push('lector_estrella');
  }

  return nuevas;
};

// Detectar alumnos en riesgo (ejecutar periódicamente o al cargar el dashboard)
const detectarAlumnosEnRiesgo = async (docenteId) => {
  try {
    // Alumnos del docente
    const { data: alumnos } = await supabase
      .from('alumnos')
      .select('id')
      .eq('docente_id', docenteId)
      .eq('activo', true);

    if (!alumnos?.length) return [];

    const alumnoIds = alumnos.map(a => a.id);

    // Calcular días desde último acceso y marcar en riesgo
    const hoy = new Date();
    const { data: progresos } = await supabase
      .from('progreso_alumnos')
      .select('alumno_id, ultimo_acceso, dias_sin_actividad')
      .in('alumno_id', alumnoIds);

    const actualizaciones = [];
    const enRiesgo = [];

    for (const p of progresos || []) {
      const ultimoAcceso = p.ultimo_acceso ? new Date(p.ultimo_acceso) : null;
      const diasSin = ultimoAcceso
        ? Math.floor((hoy - ultimoAcceso) / (1000 * 60 * 60 * 24))
        : 99;

      const esRiesgo = diasSin >= REGLAS_ADAPTACION.dias_inactividad_alerta;

      actualizaciones.push({
        alumno_id: p.alumno_id,
        dias_sin_actividad: diasSin,
        en_riesgo: esRiesgo
      });

      if (esRiesgo) enRiesgo.push(p.alumno_id);
    }

    // Actualizar en lote
    for (const act of actualizaciones) {
      await supabase
        .from('progreso_alumnos')
        .update({ dias_sin_actividad: act.dias_sin_actividad, en_riesgo: act.en_riesgo })
        .eq('alumno_id', act.alumno_id);
    }

    return enRiesgo;

  } catch (err) {
    console.error('Error detectarAlumnosEnRiesgo:', err);
    return [];
  }
};

module.exports = { actualizarProgreso, detectarAlumnosEnRiesgo };
