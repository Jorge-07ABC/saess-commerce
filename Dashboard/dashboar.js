const usuario = JSON.parse(
    localStorage.getItem('usuario') || sessionStorage.getItem('usuario') || 'null'
);
if (!usuario) {
    window.location.href = '../Iniciar sesion/index.html';
}