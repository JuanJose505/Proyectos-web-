# TecnoMovil Frontend

Web de TecnoMovil hecha con HTML, CSS y JavaScript. `index.html` contiene el acceso y el registro. `app.html` contiene el CRUD de productos. El cliente accede al catálogo y **Comprar** abre un aviso de demostración.

## Usar la versión publicada

GitHub Pages sirve el HTML, los estilos y los scripts. El navegador consulta la API configurada en `js/config.js`, que por defecto apunta a `http://127.0.0.1:3001/api`. Enciende MySQL y la API en el mismo equipo donde abrirás la web. Consulta la configuración de `FRONTEND_ORIGINS` en el [README del backend](https://github.com/JuanJose505/Proyecto-de-aula---Backend#readme). [Abrir TecnoMovil en GitHub Pages](https://juanjose505.github.io/Proyectos-web-/Proyecto%20de%20aula/).

## Desarrollo local

Para probar cambios antes de publicarlos, ejecuta `npm start` en esta carpeta y abre `http://127.0.0.1:5500`. Usa rutas relativas para los recursos y la navegación entre pantallas: GitHub Pages publica la aplicación bajo `/Proyectos-web-/Proyecto%20de%20aula/`.

## Productos y sesión

Al editar un producto, **Guardar solo existencias** usa `PATCH`. El botón principal del formulario guarda todos los campos con `PUT`.

El token JWT se guarda en `localStorage` y se elimina al pulsar **Salir**. Los eventos y el DOM están en `js/pages/`, y las llamadas HTTP están en `js/services/`.
