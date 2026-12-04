-- CreateEnum
CREATE TYPE "TipoActividad" AS ENUM ('MATERIALES', 'EJERCICIO', 'PRACTICA', 'OTRO');

-- CreateEnum
CREATE TYPE "AudienciaAnuncio" AS ENUM ('TODOS', 'DOCENTES');

-- DropForeignKey
ALTER TABLE "agendas" DROP CONSTRAINT "agendas_asignaturaId_fkey";

-- DropForeignKey
ALTER TABLE "agendas_estudiantes" DROP CONSTRAINT "agendas_estudiantes_agendaId_fkey";

-- DropForeignKey
ALTER TABLE "agendas_estudiantes" DROP CONSTRAINT "agendas_estudiantes_estudianteId_fkey";

-- DropForeignKey
ALTER TABLE "agendas_grupos" DROP CONSTRAINT "agendas_grupos_agendaId_fkey";

-- DropForeignKey
ALTER TABLE "agendas_grupos" DROP CONSTRAINT "agendas_grupos_grupoId_fkey";

-- DropForeignKey
ALTER TABLE "conversaciones_usuarios" DROP CONSTRAINT "conversaciones_usuarios_usuarioId_fkey";

-- DropForeignKey
ALTER TABLE "docentes_asignaturas" DROP CONSTRAINT "docentes_asignaturas_asignaturaId_fkey";

-- DropForeignKey
ALTER TABLE "docentes_asignaturas" DROP CONSTRAINT "docentes_asignaturas_docenteId_fkey";

-- DropForeignKey
ALTER TABLE "docentes_grupos" DROP CONSTRAINT "docentes_grupos_docenteId_fkey";

-- DropForeignKey
ALTER TABLE "docentes_grupos" DROP CONSTRAINT "docentes_grupos_grupoId_fkey";

-- DropForeignKey
ALTER TABLE "estudiantes_grupos" DROP CONSTRAINT "estudiantes_grupos_estudianteId_fkey";

-- DropForeignKey
ALTER TABLE "estudiantes_grupos" DROP CONSTRAINT "estudiantes_grupos_grupoId_fkey";

-- DropForeignKey
ALTER TABLE "mensajes_lectura" DROP CONSTRAINT "mensajes_lectura_usuarioId_fkey";

-- DropForeignKey
ALTER TABLE "notificaciones" DROP CONSTRAINT "notificaciones_usuarioId_fkey";

-- AlterTable
ALTER TABLE "agendas" DROP COLUMN "actividades",
DROP COLUMN "asignaturaId",
DROP COLUMN "observaciones",
ADD COLUMN     "notificadoAt" TIMESTAMP(3),
ALTER COLUMN "fechaInicio" SET DATA TYPE DATE,
ALTER COLUMN "fechaFin" SET DATA TYPE DATE;

-- AlterTable
ALTER TABLE "anuncios" ADD COLUMN     "archivoNombre" TEXT,
ADD COLUMN     "archivoTamano" INTEGER,
ADD COLUMN     "archivoTipo" TEXT,
ADD COLUMN     "archivoUrl" TEXT,
ADD COLUMN     "audiencia" "AudienciaAnuncio" NOT NULL DEFAULT 'TODOS',
ADD COLUMN     "notificadoAt" TIMESTAMP(3),
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL,
ALTER COLUMN "fechaRetiro" SET DATA TYPE DATE;

-- AlterTable
ALTER TABLE "asignaturas" DROP COLUMN "descripcion";

-- AlterTable
ALTER TABLE "grupos" ADD COLUMN     "grado" TEXT NOT NULL,
ADD COLUMN     "seccion" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "mensajes" ADD COLUMN     "archivoNombre" TEXT,
ADD COLUMN     "archivoTamano" INTEGER,
ADD COLUMN     "archivoTipo" TEXT,
ADD COLUMN     "archivoUrl" TEXT,
ADD COLUMN     "editadoAt" TIMESTAMP(3),
ADD COLUMN     "eliminadoAt" TIMESTAMP(3),
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL,
ALTER COLUMN "contenido" DROP NOT NULL;

-- AlterTable
ALTER TABLE "notificaciones" ADD COLUMN     "referenciaId" INTEGER;

-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN     "cedula" TEXT,
ADD COLUMN     "debeCambiarPassword" BOOLEAN NOT NULL DEFAULT false;

-- DropTable
DROP TABLE "agendas_estudiantes";

-- DropTable
DROP TABLE "agendas_grupos";

-- CreateTable
CREATE TABLE "horarios_bloques" (
    "id" SERIAL NOT NULL,
    "docenteId" INTEGER NOT NULL,
    "grupoId" INTEGER NOT NULL,
    "asignaturaId" INTEGER NOT NULL,
    "diaSemana" INTEGER NOT NULL,
    "bloque" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "horarios_bloques_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agendas_celdas" (
    "id" SERIAL NOT NULL,
    "agendaId" INTEGER NOT NULL,
    "grupoId" INTEGER NOT NULL,
    "asignaturaId" INTEGER NOT NULL,
    "fecha" DATE NOT NULL,
    "bloque" INTEGER NOT NULL,
    "duracionBloques" INTEGER NOT NULL DEFAULT 1,
    "tipoActividad" "TipoActividad" NOT NULL DEFAULT 'OTRO',
    "descripcion" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "agendas_celdas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agendas_notas" (
    "id" SERIAL NOT NULL,
    "agendaId" INTEGER NOT NULL,
    "grupoId" INTEGER NOT NULL,
    "nota" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "agendas_notas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anuncios_lectura" (
    "anuncioId" INTEGER NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "leidoAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "anuncios_lectura_pkey" PRIMARY KEY ("anuncioId","usuarioId")
);

-- CreateTable
CREATE TABLE "configuraciones" (
    "id" SERIAL NOT NULL,
    "clave" TEXT NOT NULL,
    "valor" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "configuraciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "preguntas_frecuentes" (
    "id" SERIAL NOT NULL,
    "pregunta" TEXT NOT NULL,
    "respuesta" TEXT NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "preguntas_frecuentes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "horarios_bloques_docenteId_idx" ON "horarios_bloques"("docenteId");

-- CreateIndex
CREATE INDEX "horarios_bloques_grupoId_idx" ON "horarios_bloques"("grupoId");

-- CreateIndex
CREATE UNIQUE INDEX "horarios_bloques_docenteId_diaSemana_bloque_key" ON "horarios_bloques"("docenteId", "diaSemana", "bloque");

-- CreateIndex
CREATE UNIQUE INDEX "horarios_bloques_grupoId_diaSemana_bloque_key" ON "horarios_bloques"("grupoId", "diaSemana", "bloque");

-- CreateIndex
CREATE INDEX "agendas_celdas_grupoId_fecha_idx" ON "agendas_celdas"("grupoId", "fecha");

-- CreateIndex
CREATE UNIQUE INDEX "agendas_celdas_agendaId_fecha_bloque_key" ON "agendas_celdas"("agendaId", "fecha", "bloque");

-- CreateIndex
CREATE UNIQUE INDEX "agendas_notas_agendaId_grupoId_key" ON "agendas_notas"("agendaId", "grupoId");

-- CreateIndex
CREATE UNIQUE INDEX "configuraciones_clave_key" ON "configuraciones"("clave");

-- CreateIndex
CREATE INDEX "preguntas_frecuentes_activo_orden_idx" ON "preguntas_frecuentes"("activo", "orden");

-- CreateIndex
CREATE INDEX "agendas_fechaInicio_fechaFin_idx" ON "agendas"("fechaInicio", "fechaFin");

-- CreateIndex
CREATE UNIQUE INDEX "agendas_docenteId_fechaInicio_fechaFin_key" ON "agendas"("docenteId", "fechaInicio", "fechaFin");

-- CreateIndex
CREATE INDEX "anuncios_publicado_audiencia_fechaPublicacion_idx" ON "anuncios"("publicado", "audiencia", "fechaPublicacion");

-- CreateIndex
CREATE INDEX "bitacora_usuarioId_accion_fecha_idx" ON "bitacora"("usuarioId", "accion", "fecha");

-- CreateIndex
CREATE INDEX "bitacora_fecha_idx" ON "bitacora"("fecha");

-- CreateIndex
CREATE UNIQUE INDEX "grupos_grado_seccion_key" ON "grupos"("grado", "seccion");

-- CreateIndex
CREATE INDEX "mensajes_conversacionId_createdAt_idx" ON "mensajes"("conversacionId", "createdAt");

-- CreateIndex
CREATE INDEX "mensajes_lectura_usuarioId_leidoAt_idx" ON "mensajes_lectura"("usuarioId", "leidoAt");

-- CreateIndex
CREATE INDEX "notificaciones_usuarioId_leida_createdAt_idx" ON "notificaciones"("usuarioId", "leida", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_cedula_key" ON "usuarios"("cedula");

-- CreateIndex
CREATE INDEX "usuarios_rol_activo_idx" ON "usuarios"("rol", "activo");

-- AddForeignKey
ALTER TABLE "docentes_grupos" ADD CONSTRAINT "docentes_grupos_docenteId_fkey" FOREIGN KEY ("docenteId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "docentes_grupos" ADD CONSTRAINT "docentes_grupos_grupoId_fkey" FOREIGN KEY ("grupoId") REFERENCES "grupos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "docentes_asignaturas" ADD CONSTRAINT "docentes_asignaturas_docenteId_fkey" FOREIGN KEY ("docenteId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "docentes_asignaturas" ADD CONSTRAINT "docentes_asignaturas_asignaturaId_fkey" FOREIGN KEY ("asignaturaId") REFERENCES "asignaturas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "estudiantes_grupos" ADD CONSTRAINT "estudiantes_grupos_estudianteId_fkey" FOREIGN KEY ("estudianteId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "estudiantes_grupos" ADD CONSTRAINT "estudiantes_grupos_grupoId_fkey" FOREIGN KEY ("grupoId") REFERENCES "grupos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "horarios_bloques" ADD CONSTRAINT "horarios_bloques_docenteId_fkey" FOREIGN KEY ("docenteId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "horarios_bloques" ADD CONSTRAINT "horarios_bloques_grupoId_fkey" FOREIGN KEY ("grupoId") REFERENCES "grupos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "horarios_bloques" ADD CONSTRAINT "horarios_bloques_asignaturaId_fkey" FOREIGN KEY ("asignaturaId") REFERENCES "asignaturas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendas_celdas" ADD CONSTRAINT "agendas_celdas_agendaId_fkey" FOREIGN KEY ("agendaId") REFERENCES "agendas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendas_celdas" ADD CONSTRAINT "agendas_celdas_grupoId_fkey" FOREIGN KEY ("grupoId") REFERENCES "grupos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendas_celdas" ADD CONSTRAINT "agendas_celdas_asignaturaId_fkey" FOREIGN KEY ("asignaturaId") REFERENCES "asignaturas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendas_notas" ADD CONSTRAINT "agendas_notas_agendaId_fkey" FOREIGN KEY ("agendaId") REFERENCES "agendas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendas_notas" ADD CONSTRAINT "agendas_notas_grupoId_fkey" FOREIGN KEY ("grupoId") REFERENCES "grupos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anuncios_lectura" ADD CONSTRAINT "anuncios_lectura_anuncioId_fkey" FOREIGN KEY ("anuncioId") REFERENCES "anuncios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anuncios_lectura" ADD CONSTRAINT "anuncios_lectura_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversaciones_usuarios" ADD CONSTRAINT "conversaciones_usuarios_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mensajes_lectura" ADD CONSTRAINT "mensajes_lectura_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificaciones" ADD CONSTRAINT "notificaciones_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
