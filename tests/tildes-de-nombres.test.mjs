// TILDES DE LOS NOMBRES PARA LA VOZ: los reportes del hospital traen los
// nombres en MAYUSCULAS y sin tilde ("JOSE PEREZ"), y el sintetizador acentua
// mal la silaba ("peRÉZ"). Solo al texto HABLADO se le ponen las tildes de los
// nombres y apellidos comunes; lo que se muestra o se guarda no cambia.
import assert from 'node:assert/strict'
import test from 'node:test'

const { conTildeDeNombre } = await import('@/lib/turnos/tildes-de-nombres')
const { nombreParaLaVoz, textoDelLlamado, VOZ_INICIAL } = await import('@/lib/turnos/voz-del-llamado')

test('un nombre comun sin tilde se dice con su tilde', () => {
  assert.equal(nombreParaLaVoz('JOSE PEREZ', 'completo'), 'José Pérez')
  assert.equal(nombreParaLaVoz('MARIA SOFIA DIAZ BELTRAN', 'completo'), 'María Sofía Díaz Beltrán')
})

test('la ene escrita como n se recupera en los apellidos sin ambiguedad', () => {
  assert.equal(nombreParaLaVoz('ANDRES MUNOZ IBANEZ', 'completo'), 'Andrés Muñoz Ibáñez')
})

test('una palabra que ya trae tilde se queda igual', () => {
  assert.equal(nombreParaLaVoz('MARÍA RAMÍREZ', 'completo'), 'María Ramírez')
  assert.equal(conTildeDeNombre('ramírez'), 'ramírez')
})

test('una palabra desconocida o que no lleva tilde no cambia', () => {
  assert.equal(nombreParaLaVoz('YURANIS RUIZ BUELVAS', 'completo'), 'Yuranis Ruiz Buelvas')
  assert.equal(conTildeDeNombre('xyzzy'), 'xyzzy')
})

test('las particulas siguen en minuscula', () => {
  assert.equal(nombreParaLaVoz('MARIA DE LOS ANGELES DEL RIO', 'completo'), 'María de los Ángeles del Río')
})

test('el nombre del medico tambien se dice con tilde', () => {
  const casilla = {
    moduloId: 'm', moduloNombre: 'CONS 01', moduloNumero: 1, servicioId: 's', servicioNombre: 'CONSULTA EXTERNA',
    codigo: 'C-001', nombrePaciente: 'JOSE PEREZ', profesionalNombre: 'HECTOR GOMEZ', vecesLlamado: 1,
  }
  assert.equal(textoDelLlamado({ ...VOZ_INICIAL, campos: ['nombre', 'medico'] }, casilla), 'José Pérez, con Héctor Gómez.')
})
