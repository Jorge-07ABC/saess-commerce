document.addEventListener('DOMContentLoaded', function () {
    // ---------- Límite de fecha (mayor de 18) ----------
    const inputFecha = document.getElementById('fecha_nacimiento');
    if (inputFecha) {
        const hoy = new Date();
        const anio = hoy.getFullYear() - 18;
        const mes = String(hoy.getMonth() + 1).padStart(2, '0');
        const dia = String(hoy.getDate()).padStart(2, '0');
        inputFecha.max = `${anio}-${mes}-${dia}`;
        inputFecha.min = '1900-01-01';
    }

    // ---------- Botones de ojo ----------
    function configurarOjo(idIcono, idInput) {
        const icono = document.getElementById(idIcono);
        const input = document.getElementById(idInput);
        if (!icono || !input) return;

        icono.addEventListener('click', function () {
            const mostrar = input.type === 'password';
            input.type = mostrar ? 'text' : 'password';
            icono.classList.toggle('fa-eye', !mostrar);
            icono.classList.toggle('fa-eye-slash', mostrar);
        });
    }

    configurarOjo('btn-toggle-password', 'contrasena');
    configurarOjo('btn-toggle-confirmar', 'confirmar_password');

    // ---------- Envío del formulario ----------
    const form = document.getElementById('form-registro');
    if (!form) {
        console.error('No se encontró el formulario (revisa el id del <form>)');
        return;
    }

    form.addEventListener('submit', async function (e) {
        e.preventDefault();
        console.log('submit capturado');

        const password = document.getElementById('contrasena').value;
        const confirmar = document.getElementById('confirmar_password').value;

        if (password !== confirmar) {
            alert('Las contraseñas no coinciden');
            return;
        }

        const datos = {
            nombres: document.getElementById('nombres').value.trim(),
            apellidos: document.getElementById('apellidos').value.trim(),
            cedula: document.getElementById('cedula').value.trim(),
            fecha_nacimiento: inputFecha.value,
            correo: document.getElementById('correo').value.trim(),
            telefono: document.getElementById('telefono').value.trim(),
            password: password,
            acepto_terminos: document.getElementById('terminos').checked
        };

        try {
            const res = await fetch('http://localhost:3000/api/registro', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(datos)
            });
            const data = await res.json();
            console.log(res.status, data);

            if (res.ok) {
                alert('Registro exitoso');
                form.reset();
                window.location.href = '../../Iniciar%20sesion/index.html';
            } else {
                alert(data.mensaje || data.error || 'No se pudo completar el registro');
            }
        } catch (err) {
            console.error('Error de red:', err);
            alert('No se pudo conectar con el servidor');
        }
    });
});