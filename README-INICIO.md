# Guía para Iniciar SmartBiz (Windows CMD)

## Opción 1: LOCAL (Desarrollo)

Esta opción corre el backend y frontend en tu máquina, usando Docker solo para la base de datos.

### Requisitos previos:
- Docker Desktop instalado y corriendo
- Node.js instalado

### Pasos:

1. **Iniciar PostgreSQL y Redis con Docker:**
   ```cmd
   docker-compose -f "c:\Users\ramos\Documents\innova\prueba-project\docker-compose.yml" up -d postgres redis
   ```

2. **Iniciar el Backend (en una terminal CMD nueva):**
   ```cmd
   cd c:\Users\ramos\Documents\innova\prueba-project\backend
   npm run start:dev
   ```
   - Backend API: http://localhost:3000
   - Swagger Docs: http://localhost:3000/api/docs

3. **Iniciar el Frontend (en otra terminal CMD):**
   ```cmd
   cd c:\Users\ramos\Documents\innova\prueba-project\frontend
   npm run dev
   ```
   - Frontend: http://localhost:3001

---

## Opción 2: DOCKER COMPLETO

Esta opción corre TODO en Docker (backend, frontend, base de datos, redis).

### Requisitos previos:
- Docker Desktop instalado y corriendo

### Pasos:

1. **Iniciar todos los servicios:**
   ```cmd
   docker-compose -f "c:\Users\ramos\Documents\innova\prueba-project\docker-compose.yml" up -d
   ```

2. **Acceder a los servicios:**
   - Frontend: http://localhost:3001
   - Backend API: http://localhost:3000
   - Swagger Docs: http://localhost:3000/api/docs
   - PostgreSQL: localhost:5432
   - Redis: localhost:6379

---

## Detener los servicios

### Para Docker:
```cmd
docker-compose -f "c:\Users\ramos\Documents\innova\prueba-project\docker-compose.yml" down
```

### Para servicios locales:
- Presiona `Ctrl + C` en las terminales donde está corriendo el backend y frontend

---

## Notas importantes

- **La primera vez** que arranques, asegurate que Docker Desktop esté abierto y funcionando
- **Los datos** se guardan en los volúmenes de Docker, entonces persisten aunque apagues el PC
- **Si tienes problemas** con la base de datos, puedes reiniciar los contenedores:
  ```cmd
  docker-compose -f "c:\Users\ramos\Documents\innova\prueba-project\docker-compose.yml" restart postgres redis
  ```

---

## Por qué los cambios no aparecen en Docker?

### LOCAL (modo desarrollo)
- Cuando usás `npm run dev` o `npm run start:dev`, la app corre en **modo desarrollo**
- Tiene **hot reload** - automáticamente detecta cambios y recarga
- Usa el código fuente directamente de tu carpeta

### DOCKER (modo producción)
- Cuando corrés con Docker completo, la app se construye en **modo producción**
- Usa una **copia estática** del código que se hizo cuando ejecutaste `docker-compose build`
- **No detecta cambios** - si modificás archivos después, no se ven reflejados

### Solución para ver cambios en Docker:
Cada vez que hagas cambios y quieras verlos en Docker, tenés que reconstruir:

```cmd
docker-compose -f "c:\Users\ramos\Documents\innova\prueba-project\docker-compose.yml" build
```

O simplemente reconstruí y reiniciá:

```cmd
docker-compose -f "c:\Users\ramos\Documents\innova\prueba-project\docker-compose.yml" up -d --build
```

### Recomendación:
- Para **desarrollo**: usá la Opción 1 (local) - es más rápido para ver cambios
- Para **producción o probar como quedaría**: usá la Opción 2 (Docker)

