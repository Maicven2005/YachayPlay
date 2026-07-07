const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const supabase = require('../../config/supabase');

// ─── Registro de docente ────────────────────────────────
const registrarDocente = async (req, res) => {
  try {
    const { nombre, apellido, email, password, institucion_id, grado_cargo } = req.body;

    // Verificar si el email ya existe
    const { data: existe } = await supabase
      .from('docentes')
      .select('id')
      .eq('email', email)
      .single();

    if (existe) {
      return res.status(409).json({ error: 'Este correo ya está registrado' });
    }

    // Hashear password
    const salt = await bcrypt.genSalt(12);
    const password_hash = await bcrypt.hash(password, salt);

    // Crear docente
    const { data: docente, error } = await supabase
      .from('docentes')
      .insert({
        id: uuidv4(),
        nombre,
        apellido,
        email: email.toLowerCase(),
        password_hash,
        institucion_id: institucion_id || null,
        grado_cargo: grado_cargo || null
      })
      .select('id, nombre, apellido, email, grado_cargo, creado_en')
      .single();

    if (error) throw error;

    // Generar token
    const token = jwt.sign(
      { id: docente.id, email: docente.email, nombre: docente.nombre },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.status(201).json({
      mensaje: '✅ Docente registrado exitosamente',
      docente,
      token
    });

  } catch (err) {
    console.error('Error registro:', err);
    res.status(500).json({ error: 'Error al registrar el docente' });
  }
};

// ─── Login de docente ───────────────────────────────────
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Buscar docente
    const { data: docente, error } = await supabase
      .from('docentes')
      .select('id, nombre, apellido, email, password_hash, grado_cargo, institucion_id, activo')
      .eq('email', email.toLowerCase())
      .single();

    if (error || !docente) {
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }

    if (!docente.activo) {
      return res.status(403).json({ error: 'Cuenta desactivada. Contacta a tu UGEL.' });
    }

    // Verificar password
    const valido = await bcrypt.compare(password, docente.password_hash);
    if (!valido) {
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }

    // Generar token
    const token = jwt.sign(
      { id: docente.id, email: docente.email, nombre: docente.nombre },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    const { password_hash, ...docenteSinPassword } = docente;

    res.json({
      mensaje: `Bienvenido/a, ${docente.nombre} 🎮`,
      docente: docenteSinPassword,
      token
    });

  } catch (err) {
    console.error('Error login:', err);
    res.status(500).json({ error: 'Error al iniciar sesión' });
  }
};

// ─── Perfil del docente autenticado ────────────────────
const perfil = async (req, res) => {
  try {
    const { data: docente, error } = await supabase
      .from('docentes')
      .select(`
        id, nombre, apellido, email, grado_cargo, creado_en,
        instituciones ( nombre, ugel, distrito )
      `)
      .eq('id', req.docente.id)
      .single();

    if (error) throw error;

    res.json({ docente });

  } catch (err) {
    res.status(500).json({ error: 'Error al obtener perfil' });
  }
};

module.exports = { registrarDocente, login, perfil };
