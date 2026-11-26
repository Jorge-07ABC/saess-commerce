const form = document.getElementById('form-login');
const mensaje = document.getElementById('mensaje');
const boton = form.querySelector('.btn-submit');

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    mensaje.textContent = '';

    const correo = document.getElementById('usuario').value.trim();
    const password = document.getElementById('contrasena').value;
    const recordar = document.getElementById('recordar').checked;

    boton.disabled = true;

    try {
        const res = await fetch('http://localhost:3000/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ correo, password })
        });
        const data = await res.json();

        if (!res.ok) {
            mensaje.textContent = data.mensaje;
            return;
        }

        // Limpia cualquier sesión anterior y guarda la nueva
        localStorage.removeItem('usuario');
        sessionStorage.removeItem('usuario');
        const almacen = recordar ? localStorage : sessionStorage;
        almacen.setItem('usuario', JSON.stringify(data.usuario));

        window.location.href = '../Dashboard/index.html';
    } catch (err) {
        mensaje.textContent = 'No se pudo conectar con el servidor.';
    } finally {
        boton.disabled = false;
    }
});