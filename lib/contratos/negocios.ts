/**
 * CONTRATO CON EL BACKEND: los negocios de la plataforma (SPEC-49; SPEC-02 del
 * Backend). Solo `SUPER_ADMIN`. NO CAMBIAR EL CONTRATO SOLO AQUI.
 *
 *   GET   /api/businesses      -> [{ id, name, code, timeZone, isActive, createdAt }], por nombre
 *   POST  /api/businesses      { name, code, admin: { fullName, username, password } }
 *                              -> 201 negocio con su primer administrador | 400 (codigo o usuario repetido)
 *   PATCH /api/businesses/:id  { name?, isActive? } -> negocio. El codigo no se cambia.
 *
 * `timeZone` se puede mandar, pero no se ofrece: el Frontend pinta todas las
 * horas en la de Colombia, que es la de fabrica.
 */
export const RUTA_NEGOCIOS = '/api/businesses'
export const rutaDelNegocio = (id: string) => `${RUTA_NEGOCIOS}/${id}`
