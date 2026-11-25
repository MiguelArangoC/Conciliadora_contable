# Herramienta de conciliación: arquitectura y requisitos (v1)

Estado: borrador para validar. Fecha: 25 de noviembre de 2026.

## 1. Contexto

Herramienta web para conciliar dos listas: el auxiliar contable (izquierda) y el extracto bancario (derecha). Cada lista tiene fecha, valor y descripción. Al pulsar "Analizar", lo conciliado se pinta en verde, lo que no tiene pareja en rojo, y un panel resume el resultado. Una segunda pantalla, "No emparejados", lista cada partida pendiente con fecha, valor y una sugerencia.

El mismo motor debe servir para **pagos contra facturas** y para **cartera contra recaudos**.

**Usuarios:** 3 auxiliares contables (uso principal) y 1 contadora (revisión de resultados). No se requiere arquitectura de microservicios.

## 2. Supuestos

| ID | Supuesto |
|---|---|
| S1 | **Signos espejo:** el usuario elige el modo (Normal o Invertido) con un selector. En Invertido se multiplica por −1 el valor del extracto antes de comparar. |
| S2 | **Uno a varios:** no se concilia automáticamente. Solo se sugiere en "No emparejados" una combinación de hasta 4 partidas cuya suma coincide. |
| S3 | **Comisiones e impuestos:** se reconocen por una lista configurable de palabras clave (GMF, 4x1000, comisión, cuota de manejo). Se marcan como "probable cargo bancario", sin conciliar. |
| S4 | **Datos pegados:** el separador decimal y de miles se detecta por columna y el usuario puede corregirlo. La fecha se interpreta como DD/MM/AAAA por defecto. |
| S5 | **Tolerancia de fecha:** ±5 días, configurable. El valor debe coincidir exactamente. |
| S6 | **Moneda y periodo:** una sola moneda (COP) y un solo periodo por análisis. |
| S7 | **Volumen:** hasta 5.000 filas por lista. |

S1 a S4 surgieron como puntos abiertos y se aceptan como supuestos. S5 a S7 los necesita el motor y están por confirmar.

## 3. Requisitos funcionales

### Entrada de datos

- **RF-01.** Dos listas, auxiliar contable a la izquierda y extracto bancario a la derecha, cada una con fecha, valor y descripción.
- **RF-02.** Pegar desde Excel, CSV o texto tabulado, con vista previa y mapeo de columnas.
- **RF-03.** Agregar, editar, eliminar filas y limpiar cada lista.
- **RF-04.** Las filas con fecha o valor inválidos se resaltan y se excluyen del análisis con un aviso, sin bloquearlo.
- **RF-05.** Selectores de modo de signo (S1), formato numérico y formato de fecha (S4), con vista previa de lo interpretado.

### Motor de emparejamiento

- **RF-06.** El botón "Analizar" ejecuta la conciliación.
- **RF-07.** Emparejamiento uno a uno: mismo valor (tras aplicar el signo) y fecha más cercana dentro de la tolerancia. Cada partida participa en una sola pareja, sin doble conteo.
- **RF-08.** Desempate determinista: primero la menor diferencia de días, luego el orden de aparición.
- **RF-09.** Tolerancia de fecha configurable (0 significa fecha exacta).
- **RF-10.** El mismo motor atiende "pagos contra facturas" y "cartera contra recaudos". Solo cambian las etiquetas y el modo de signo por defecto.

### Resultados

- **RF-11.** Lo conciliado se pinta en verde y lo pendiente en rojo, en ambas listas. Al seleccionar una partida se resalta su pareja.
- **RF-12.** Panel resumen con cantidad y total conciliado y pendiente por lado, porcentaje conciliado y diferencia neta. El panel verifica que la diferencia entre totales coincida con la suma de pendientes.
- **RF-13.** Pantalla "No emparejados" con origen, fecha, valor y sugerencia por partida, con filtro por origen y por tipo de sugerencia.
- **RF-14.** Tipos de sugerencia: probable cargo bancario (S3), posible combinación uno a varios (S2), posible coincidencia fuera de tolerancia y sin sugerencia.
- **RF-15.** Lista de palabras clave de cargos bancarios editable (S3).
- **RF-16.** Exportar "No emparejados" a CSV o XLSX y copiar el resumen.
- **RF-17.** Reanalizar después de editar datos o configuración.
- **RF-18 (propuesto, por confirmar).** Informe de conciliación exportable (resumen más pendientes con sugerencias) para la revisión de la contadora.

## 4. Requisitos no funcionales

- **RNF-01 Privacidad.** Todo el procesamiento ocurre en el navegador. No se envían datos a servidores ni a telemetría.
- **RNF-02 Rendimiento.** Con 5.000 filas por lista, el análisis tarda menos de 2 segundos. El motor indexa por valor y no compara todo contra todo.
- **RNF-03 Exactitud numérica.** Los valores se manejan como enteros en la unidad mínima o como decimales exactos, nunca como punto flotante.
- **RNF-04 Determinismo.** Los mismos datos y la misma configuración producen siempre el mismo resultado.
- **RNF-05 Trazabilidad.** Cada pareja muestra por qué se formó (valor y diferencia de días).
- **RNF-06 Usabilidad.** Verde y rojo no son el único canal: se agregan iconos y etiquetas por accesibilidad. Es navegable por teclado y funciona en escritorio y tablet.
- **RNF-07 Compatibilidad.** Las dos últimas versiones de Chrome, Edge, Firefox y Safari.
- **RNF-08 Seguridad.** El contenido pegado se muestra siempre como texto, para evitar inyección de HTML.
- **RNF-09 Mantenibilidad.** El motor es independiente de la interfaz, con funciones puras y pruebas unitarias para valores repetidos, signos y formatos.
- **RNF-10 Localización.** Interfaz en español de Colombia, con valores en COP.
- **RNF-11 Despliegue.** Sitio estático, sin backend.
- **RNF-12 Tolerancia a errores.** Un fallo de lectura no borra los datos ya cargados.

## 5. Arquitectura

### 5.1 Decisión principal

Una sola aplicación web que corre entera en el navegador de cada usuario, sin backend. Con 4 usuarios, datos pegados desde Excel y el requisito de privacidad (RNF-01), un servidor no aporta nada en v1: no hay nada que guardar ni compartir, y se evita mantenerlo, asegurarlo y pagarlo.

### 5.2 Vista general

```
Hosting estático (solo entrega los archivos)
        │
        ▼
Navegador de cada usuario
  ├─ Interfaz ........ Conciliación · No emparejados · Ajustes
  ├─ Estado .......... listas, ajustes y resultado
  └─ Motor (funciones puras)
       Lector → Normalizador → Emparejador → Sugerencias

Más adelante, solo si hace falta: servicio mínimo + base de datos
```

### 5.3 Capas

- **Motor:** TypeScript puro, sin nada de interfaz. Recibe las dos listas y la configuración, y devuelve parejas, pendientes y sugerencias. Es lo que se prueba con los casos de aceptación y lo que se reutilizaría si algún día aparece un backend. Los valores se manejan como enteros (RNF-03).
- **Estado:** un solo objeto con listas, ajustes y resultado. "Analizar" es una función que calcula el resultado a partir de las listas y los ajustes; el resultado no se edita a mano.
- **Interfaz:** las dos pantallas y los ajustes. La exportación a CSV y XLSX vive aquí.

### 5.4 Algoritmo de emparejamiento

1. **Normalizar:** aplicar el modo de signo (S1), interpretar formatos de número y fecha (S4) y convertir los valores a enteros.
2. **Agrupar por valor:** construir un índice de ambas listas por valor exacto.
3. **Emparejar dentro de cada grupo:** calcular los pares candidatos cuya diferencia de fechas esté dentro de la tolerancia (S5), ordenarlos por menor diferencia de días y, en empate, por orden de aparición, y asignar de forma voraz mientras ninguna de las dos partidas esté usada (RF-07, RF-08).
4. **Pendientes:** las partidas no usadas pasan a "No emparejados".
5. **Sugerencias** para cada pendiente, en este orden de prioridad: probable cargo bancario (S3), coincidencia fuera de tolerancia, combinación uno a varios acotada a 4 partidas y a una ventana de fechas (S2), o sin sugerencia.
6. **Resumen y cuadre:** calcular totales y verificar que la diferencia entre listas coincida con la suma de pendientes (RF-12).

### 5.5 Stack propuesto

Vite + TypeScript, React para la interfaz, Vitest para probar el motor y SheetJS para exportar a Excel. Se despliega como sitio estático (Vercel, Netlify o incluso un servidor de la oficina).

### 5.6 Estructura de carpetas

```
src/
  motor/    lector.ts, normalizador.ts, emparejador.ts, sugerencias.ts, tipos.ts, *.test.ts
  estado/   store.ts
  ui/       Conciliacion, NoEmparejados, Ajustes
```

### 5.7 Persistencia de ajustes

La tolerancia, las palabras clave de cargos y los formatos se guardan en el navegador de cada auxiliar. Para que los cuatro usuarios compartan la misma configuración, se ofrece exportar e importar un archivo JSON de ajustes. Los datos contables no se guardan por defecto.

### 5.8 Acceso

Como los datos no salen del navegador, el riesgo de publicar la aplicación es bajo. Si se quiere restringir el acceso, se puede poner una contraseña desde el hosting.

### 5.9 Evolución futura

Se agregaría un backend solo si aparece alguna de estas necesidades: historial de conciliaciones por mes, aprobación o firma de la contadora, o trabajo compartido sobre una misma conciliación. Aun así sería un monolito pequeño (una API y una base de datos) que reutiliza el motor, sin microservicios.

## 6. Fuera de alcance en v1

Conciliación manual, uno a varios automático, multimoneda, cuentas y persistencia de datos contables, lectura directa de PDF e integración con sistemas contables.

## 7. Casos de aceptación clave

1. Tres valores iguales en cada lista, con fechas distintas: cada uno se empareja con el de fecha más cercana y ninguno se usa dos veces.
2. Tres valores iguales en el auxiliar y dos en el extracto: quedan dos parejas y un pendiente.
3. Modo Invertido: un pago de −500.000 en libros y +500.000 en el extracto se concilian.
4. Un cargo de 4x1000 sin pareja en libros aparece como "probable cargo bancario".
5. El texto "1.234,56" y el texto "1,234.56" producen el mismo valor tras elegir el formato correspondiente.

## 8. Siguiente paso

Construir primero el motor con sus pruebas, porque ahí está el riesgo (emparejamiento, signos y formatos), y después la interfaz sobre algo ya verificado.
