# TAREA-4-FULL-STACK (Node + Express + MySQL + JWT)

Proyecto CRUD de productos con autenticación JWT.

## Requisitos
- Node.js 18+
- MySQL (local)

## Instalación
```bash
npm install
Configuración (.env)

Crea un archivo .env en la raíz:

JWT_SECRET=TU_SECRET
JWT_EXPIRES=24h
DB_HOST=localhost
DB_USER=root
DB_PASS=TU_PASSWORD
DB_NAME=proyectojs
DB_PORT=3306

Ejecutar
npm start

Servidor:

http://localhost:3000

Rutas
Auth

POST /api/register

POST /api/login

Productos (protegidas con JWT)

GET /api/productos

POST /api/productos

PUT /api/productos/:id

DELETE /api/productos/:id

Uso

Abre http://localhost:3000

Login → guarda token en localStorage

En panel se consume CRUD con Authorization: Bearer TOKEN

Logout borra token y regresa al login


Luego subes README:

```bash
git add README.md
git commit -m "Add README"
git push
