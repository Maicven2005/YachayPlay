const { v4: uuidv4 } = require('uuid');
const supabase = require('../../config/supabase');

// POST /api/ia/ejercicio — Generar ejercicio con IA
// Usa la API de Anthropic (Claude) para generar ejercicios contextualizados
const generarEjercicio = async (req, res) => {
  try {
    const { tipo = 'matematica', nivel = 1, grado = 2, subtipo } = req.body;

    const contextos = [
      'Mercado Modelo de Huánuco',
      'río Huallaga',
      'sitio arqueológico Kotosh',
      'comunidad de Churubamba',
      'cosecha de papa en los Andes de Huánuco',
      'feria de animales en Pillco Marca',
      'cultivo de cacao en Tingo María',
      'familia quechuahablante de Huánuco'
    ];
    const contexto = contextos[Math.floor(Math.random() * contextos.length)];

    const prompt = construirPrompt({ tipo, nivel, grado, subtipo, contexto });

    // Llamar a la API de Anthropic
    const respuestaIA = await llamarClaudeAPI(prompt);

    if (!respuestaIA) {
      return res.status(503).json({ error: 'No se pudo conectar con la IA. Usando ejercicio del banco local.' });
    }

    // Parsear JSON de la respuesta
    let ejercicioGenerado;
    try {
      const jsonMatch = respuestaIA.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('No se encontró JSON válido');
      ejercicioGenerado = JSON.parse(jsonMatch[0]);
    } catch (parseErr) {
      console.error('Error parseando respuesta IA:', parseErr);
      return res.status(422).json({ error: 'La IA devolvió un formato inválido' });
    }

    // Guardar en base de datos para reusar
    const nuevoId = uuidv4();
    await supabase.from('ejercicios').insert({
      id: nuevoId,
      tipo,
      subtipo: subtipo || tipo,
      nivel: parseInt(nivel),
      grado: parseInt(grado),
      pregunta_es: ejercicioGenerado.pregunta_es,
      pregunta_qu: ejercicioGenerado.pregunta_qu || null,
      opciones: ejercicioGenerado.opciones,
      respuesta: ejercicioGenerado.respuesta,
      contexto: 'huanuco',
      generado_por_ia: true
    });

    res.json({
      ejercicio: { id: nuevoId, ...ejercicioGenerado },
      contexto_usado: contexto,
      generado_por: 'Yachay AI'
    });

  } catch (err) {
    console.error('Error generarEjercicio IA:', err);
    res.status(500).json({ error: 'Error al generar ejercicio con IA' });
  }
};

// POST /api/ia/recomendacion — Recomendación pedagógica para el docente
const recomendacionDocente = async (req, res) => {
  try {
    const { alumno_id } = req.body;

    // Obtener datos del alumno
    const { data: alumno } = await supabase
      .from('alumnos')
      .select('nombre, grado, lengua_materna')
      .eq('id', alumno_id)
      .single();

    const { data: progreso } = await supabase
      .from('progreso_alumnos')
      .select('*')
      .eq('alumno_id', alumno_id)
      .single();

    const { data: sesiones } = await supabase
      .from('sesiones')
      .select('tipo, correctas, total_preguntas, jugada_en')
      .eq('alumno_id', alumno_id)
      .order('jugada_en', { ascending: false })
      .limit(5);

    const contextoAlumno = {
      nombre: alumno?.nombre,
      grado: alumno?.grado,
      lengua_materna: alumno?.lengua_materna,
      nivel_matematica: progreso?.nivel_matematica || 1,
      nivel_lectura: progreso?.nivel_lectura || 1,
      dias_sin_actividad: progreso?.dias_sin_actividad || 0,
      sesiones_recientes: sesiones || []
    };

    const prompt = `Eres un asesor pedagógico experto en Educación Intercultural Bilingüe (EIB) del Perú, con experiencia en comunidades quechuahablantes de Huánuco.

Datos del alumno:
${JSON.stringify(contextoAlumno, null, 2)}

Genera una recomendación pedagógica concreta y empática para el docente. Incluye:
1. Diagnóstico breve (2 líneas)
2. Estrategia de intervención específica (3 acciones concretas)
3. Recursos o actividades sugeridas adaptadas al contexto cultural de Huánuco

Responde en español, máximo 150 palabras. Tono cálido y profesional.`;

    const recomendacion = await llamarClaudeAPI(prompt);

    res.json({
      recomendacion: recomendacion || generarRecomendacionLocal(contextoAlumno),
      alumno: alumno?.nombre,
      generado_por: 'Yachay AI'
    });

  } catch (err) {
    res.status(500).json({ error: 'Error al generar recomendación' });
  }
};

// ─── Helper: llamar a Claude API ────────────────────────
const llamarClaudeAPI = async (prompt) => {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.warn('⚠️  ANTHROPIC_API_KEY no configurada');
    return null;
  }

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1000,
        messages: [{ role: 'user', content: prompt }]
      })
    });

    const data = await response.json();
    return data.content?.[0]?.text || null;

  } catch (err) {
    console.error('Error llamando Claude API:', err);
    return null;
  }
};

// ─── Helper: construir prompt para ejercicios ───────────
const construirPrompt = ({ tipo, nivel, grado, subtipo, contexto }) => {
  const operacion = subtipo || (tipo === 'matematica' ? 'suma' : 'vocabulario');

  return `Eres un experto en educación primaria intercultural bilingüe de Huánuco, Perú.

Genera UN ejercicio de ${tipo} (operación: ${operacion}) para:
- Nivel de dificultad: ${nivel} de 5
- Grado escolar: ${grado}° de primaria  
- Contexto cultural: ${contexto}
- Lenguas: español y quechua del Huallaga

IMPORTANTE: El ejercicio debe usar situaciones reales de la vida cotidiana en Huánuco (mercados, ríos, cosechas, animales locales, lugares como Kotosh o el río Huallaga).

Responde SOLO con este JSON (sin texto antes ni después):
{
  "pregunta_es": "pregunta en español aquí",
  "pregunta_qu": "pregunta en quechua aquí (puede ser null si no aplica)",
  "opciones": [
    {"texto_es": "opción 1", "correcto": false},
    {"texto_es": "opción 2", "correcto": true},
    {"texto_es": "opción 3", "correcto": false},
    {"texto_es": "opción 4", "correcto": false}
  ],
  "respuesta": "respuesta correcta en texto",
  "explicacion": "por qué esa es la respuesta correcta"
}`;
};

// Recomendación local como fallback si no hay API key
const generarRecomendacionLocal = (alumno) => {
  const { nombre, dias_sin_actividad, nivel_matematica, nivel_lectura } = alumno;
  if (dias_sin_actividad >= 7) {
    return `🔴 ${nombre} lleva ${dias_sin_actividad} días sin actividad. Se recomienda una visita domiciliaria o llamada a los padres para identificar barreras de acceso al dispositivo.`;
  }
  if (nivel_matematica === 1) {
    return `🟡 ${nombre} está en nivel inicial de matemáticas. Trabajar sumas concretas usando objetos del aula (piedras, semillas de maíz) antes de usar la app.`;
  }
  return `✅ ${nombre} avanza bien. Reforzar la conexión entre ejercicios digitales y actividades orales en quechua.`;
};

module.exports = { generarEjercicio, recomendacionDocente };
