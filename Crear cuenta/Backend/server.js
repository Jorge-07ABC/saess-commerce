require('dotenv').config();

const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const bcrypt = require('bcrypt');

const app = express();
app.use(cors());
app.use(express.json());

const ID_ROL_CLIENTE = 4; // Cambia este número según tu tabla de roles
const EDAD_MINIMA = 18;

const regexCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const regexCedula = /^\d{5,20}$/;

// Conexión a MySQL con pool (se reconecta sola si se cae)
const db = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10
});

db.getConnection()
    .then((conn) => {
        console.log('Conectado correctamente a saescommerce.');
        conn.release();
    })
    .catch((err) => console.error('Error conectando a MySQL:', err));

// ---------- Funciones auxiliares ----------

function calcularEdad(fechaTexto) {
    if (typeof fechaTexto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fechaTexto)) return null;

    const [anio, mes, dia] = fechaTexto.split('-').map(Number);
    const nacimiento = new Date(anio, mes - 1, dia);

    // Rechaza fechas inexistentes (31 de febrero) y años absurdos
    if (nacimiento.getFullYear() !== anio ||
        nacimiento.getMonth() !== mes - 1 ||
        nacimiento.getDate() !== dia ||
        anio < 1900) return null;

    const hoy = new Date();
    let edad = hoy.getFullYear() - anio;
    const diferenciaMes = hoy.getMonth() - (mes - 1);
    if (diferenciaMes < 0 || (diferenciaMes === 0 && hoy.getDate() < dia)) {
        edad--;
    }
    return edad;
}

// ---------- Registro ----------

app.post('/api/registro', async (req, res) => {
    console.log('BODY RECIBIDO:', req.body);

    const { nombres, apellidos, cedula, fecha_nacimiento, correo, telefono, password, acepto_terminos } = req.body;

    const camposTexto = [nombres, apellidos, cedula, fecha_nacimiento, correo, telefono, password];
    if (!camposTexto.every((c) => typeof c === 'string')) {
        return res.status(400).json({ mensaje: 'Los datos enviados no son válidos.' });
    }

    if (!nombres || !apellidos || !cedula || !fecha_nacimiento || !correo || !telefono || !password) {
        return res.status(400).json({ mensaje: 'Todos los campos marcados con (*) son obligatorios.' });
    }

    const correoLimpio = correo.trim().toLowerCase();
    if (!regexCorreo.test(correoLimpio)) {
        return res.status(400).json({ mensaje: 'El correo no tiene un formato válido.' });
    }

    if (!regexCedula.test(String(cedula))) {
        return res.status(400).json({ mensaje: 'La cédula solo debe contener números.' });
    }

    if (password.length < 8 || password.length > 72) {
        return res.status(400).json({ mensaje: 'La contraseña debe tener entre 8 y 72 caracteres.' });
    }

    const edad = calcularEdad(fecha_nacimiento);
    if (edad === null) {
        return res.status(400).json({ mensaje: 'La fecha de nacimiento no es válida.' });
    }
    if (edad < EDAD_MINIMA) {
        return res.status(400).json({ mensaje: `Debes ser mayor de ${EDAD_MINIMA} años para registrarte.` });
    }

    if (acepto_terminos !== true) {
        return res.status(400).json({ mensaje: 'Debe aceptar los Términos y Condiciones.' });
    }

    try {
        const passwordHash = await bcrypt.hash(password, 10);

        const sql = `
            INSERT INTO usuarios
                (nombre, Apellidos, Cedula, Fecha_nacimiento, correo, password, telefono,
                 id_rol, acepto_terminos, fecha_aceptacion_terminos, fecha_registro)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, NOW(), NOW())
        `;

        const [result] = await db.query(sql, [
            nombres, apellidos, cedula, fecha_nacimiento, correoLimpio, passwordHash, telefono, ID_ROL_CLIENTE
        ]);

        res.status(201).json({
            mensaje: '¡Datos guardados correctamente!',
            id_usuario: result.insertId
        });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ mensaje: 'La cédula o el correo ya se encuentran registrados.' });
        }
        console.error('Error en registro:', err);
        res.status(500).json({ mensaje: 'Error al procesar el registro.' });
    }
});

// ---------- Login ----------

app.post('/api/login', async (req, res) => {
    const { correo, password } = req.body;

    if (!correo || !password) {
        return res.status(400).json({ mensaje: 'Ingresa tu correo y contraseña.' });
    }

    try {
        const [filas] = await db.query(
            'SELECT id_usuario, nombre, correo, password, id_rol FROM usuarios WHERE correo = ?',
            [correo.trim().toLowerCase()]
        );

        // Mismo mensaje si el correo no existe o la contraseña falla
        const mensajeError = 'Correo o contraseña incorrectos.';
        if (filas.length === 0) {
            return res.status(401).json({ mensaje: mensajeError });
        }

        const usuario = filas[0];
        const coincide = await bcrypt.compare(password, usuario.password);
        if (!coincide) {
            return res.status(401).json({ mensaje: mensajeError });
        }

        res.json({
            mensaje: 'Inicio de sesión correcto.',
            usuario: {
                id_usuario: usuario.id_usuario,
                nombre: usuario.nombre,
                correo: usuario.correo,
                id_rol: usuario.id_rol
            }
        });
    } catch (err) {
        console.error('Error en login:', err);
        res.status(500).json({ mensaje: 'Error al iniciar sesión.' });
    }
});

// ---------- Solicitud de eliminación de datos ----------

app.post('/api/solicitud-eliminacion', async (req, res) => {
    const { correo, password } = req.body;

    if (!correo || !password) {
        return res.status(400).json({ mensaje: 'Ingresa tu correo y contraseña para confirmar tu identidad.' });
    }

    try {
        const [filas] = await db.query(
            'SELECT id_usuario, password FROM usuarios WHERE correo = ?',
            [correo.trim().toLowerCase()]
        );

        if (filas.length === 0 || !(await bcrypt.compare(password, filas[0].password))) {
            return res.status(401).json({ mensaje: 'Correo o contraseña incorrectos.' });
        }

        const idUsuario = filas[0].id_usuario;

        const [pendientes] = await db.query(
            "SELECT id_solicitud FROM solicitudes_eliminacion WHERE id_usuario = ? AND estado = 'pendiente'",
            [idUsuario]
        );
        if (pendientes.length > 0) {
            return res.status(409).json({ mensaje: 'Ya tienes una solicitud de eliminación pendiente.' });
        }

        await db.query(
            "INSERT INTO solicitudes_eliminacion (id_usuario, fecha_solicitud, estado) VALUES (?, NOW(), 'pendiente')",
            [idUsuario]
        );

        res.status(201).json({ mensaje: 'Tu solicitud de eliminación de datos fue registrada.' });
    } catch (err) {
        console.error('Error en solicitud de eliminación:', err);
        res.status(500).json({ mensaje: 'Error al registrar la solicitud.' });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Servidor backend activo en http://localhost:${PORT}`);
});