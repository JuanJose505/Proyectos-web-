# TecnoMovil Frontend

Web de TecnoMovil hecha con HTML, CSS y JavaScript. `index.html` contiene el acceso y el registro. `app.html` contiene el CRUD de productos. El cliente accede al catálogo y **Comprar** abre un aviso de demostración.

## Ejecutar

1. En el repositorio **Proyecto-de-aula---Backend**, configura MySQL e inicia la API en el puerto 3001.
2. En esta carpeta, ejecuta `npm start` con Node.js.
3. Abre `http://127.0.0.1:5500`. Si cambias la dirección de la API, edita `js/config.js` y configura el origen del frontend en el `.env` del backend.

Al editar un producto, **Guardar solo existencias** usa `PATCH`. El botón principal del formulario guarda todos los campos con `PUT`.

El token JWT se guarda en `localStorage` y se elimina al pulsar **Salir**. Los eventos y el DOM están en `js/pages/`, y las llamadas HTTP están en `js/services/`.
