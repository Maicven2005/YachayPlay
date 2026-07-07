const { v4: uuidv4 } = require('uuid');
const supabase = require('../../config/supabase');

// GET /api/alumnos — Lista alumnos del docente autenticado
const listarAlumnos = async (req, res) => {
  try {
    const { data: alumnos, error } = await supabase
      .from('alumnos')
      .select(`
        id, nombre, apellido, codigo, grado, seccion, lengua_materna, creado_en,
        progreso_alumnos (
          nivel_matematica, nivel_lectura, nivel_escritura,
          puntaje_total, racha_dias, en_riesgo, ultimo_acceso, dias_sin_actividad
        )
      `)
      .eq('docente_id', req.docente.id)
      .eq('activo', true)
      .order('grado')
      .order('apellido');

    if (error) throw error;

    // Calcular estado de cada alumno
    const alumnosConEstado = alumnos.map(a => {
      const prog = a.progreso_alumnos?.[0] || {};
      return {
        ...a,
        estado: prog.en_riesgo ? 'riesgo' :
                prog.dias_sin_actividad >= 5 ? 'inactivo' : 'activo'
      };
    });

    res.json({ alumnos: alumnosConEstado, total: alumnos.length });

  } catch (err) {
    console.error('Error listarAlumnos:', err);
    res.status(500).json({ error: 'Error al obtener alumnos' });
  }
};

// POST /api/alumnos — Crear alumno
const crearAlumno = async (req, res) => {
  try {
    const { nombre, apellido, codigo, grado, seccion, lengua_materna } = req.body;

    // Obtener institución del docente
    const { data: docente } = await supabase
      .from('docentes')
      .select('institucion_id')
      .eq('id', req.docente.id)
      .single();

    const alumnoId = uuidv4();

    const { data: alumno, error } = await supabase
      .from('alumnos')
      .insert({
        id: alumnoId,
        nombre,
        apellido,
        codigo: codigo || null,
        grado: parseInt(grado),
        seccion: seccion || 'A',
        lengua_materna: lengua_materna || 'quechua',
        docente_id: req.docente.id,
        institucion_id: docente?.institucion_id || null
      })
      .select()
      .single();

    if (error) throw error;

    // Crear registro de progreso inicial
    await supabase.from('progreso_alumnos').insert({
      id: uuidv4(),
      alumno_id: alumnoId,
      nivel_matematica: 1,
      nivel_lectura: 1,
      nivel_escritura: 1,
      puntaje_total: 0,
      insignias: [],
      racha_dias: 0,
      dias_sin_actividad: 0,
      en_riesgo: false
    });

    res.status(201).json({ mensaje: 'Alumno creado exitosamente', alumno });

  } catch (err) {
    console.error('Error crearAlumno:', err);
    res.status(500).json({ error: 'Error al crear el alumno' });
  }
};

// GET /api/alumnos/:id — Detalle de un alumno
const obtenerAlumno = async (req, res) => {
  try {
    const { data: alumno, error } = await supabase
      .from('alumnos')
      .select(`
        *,
        progreso_alumnos (*),
        instituciones ( nombre, ugel, distrito )
      `)
      .eq('id', req.params.id)
      .eq('docente_id', req.docente.id)
      .single();

    if (error || !alumno) {
      return res.status(404).json({ error: 'Alumno no encontrado' });
    }

    // Últimas 5 sesiones
    const { data: sesiones } = await supabase
      .from('sesiones')
      .select('tipo, puntaje, correctas, total_preguntas, nivel_fin, jugada_en')
      .eq('alumno_id', req.params.id)
      .eq('completada', true)
      .order('jugada_en', { ascending: false })
      .limit(5);

    res.json({ alumno, sesiones_recientes: sesiones || [] });

  } catch (err) {
    res.status(500).json({ error: 'Error al obtener el alumno' });
  }
};

// PUT /api/alumnos/:id — Actualizar alumno
const actualizarAlumno = async (req, res) => {
  try {
    const { nombre, apellido, grado, seccion, lengua_materna } = req.body;

    const { data, error } = await supabase
      .from('alumnos')
      .update({ nombre, apellido, grado: parseInt(grado), seccion, lengua_materna })
      .eq('id', req.params.id)
      .eq('docente_id', req.docente.id)
      .select()
      .single();

    if (error) throw error;
    res.json({ mensaje: 'Alumno actualizado', alumno: data });

  } catch (err) {
    res.status(500).json({ error: 'Error al actualizar el alumno' });
  }
};

// DELETE /api/alumnos/:id — Desactivar (soft delete)
const eliminarAlumno = async (req, res) => {
  try {
    await supabase
      .from('alumnos')
      .update({ activo: false })
      .eq('id', req.params.id)
      .eq('docente_id', req.docente.id);

    res.json({ mensaje: 'Alumno desactivado correctamente' });
  } catch (err) {
    res.status(500).json({ error: 'Error al eliminar el alumno' });
  }
};

module.exports = { listarAlumnos, crearAlumno, obtenerAlumno, actualizarAlumno, eliminarAlumno };
