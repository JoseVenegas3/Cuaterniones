# De los cuaterniones a la actitud de un satélite

Material para entender la actitud de satélites (ADCS) desde cero, en tres partes que comparten las mismas ecuaciones:

1. **[Lecciones interactivas](https://josevenegas3.github.io/cuaterniones-adcs/)** sobre cuaterniones: manipulas una escena 3D mientras lees y cada paso tiene una misión que se verifica sola.
2. **[Laboratorio de actitud](https://josevenegas3.github.io/cuaterniones-adcs/laboratorio.html)**: un CubeSat 6U con cuatro escenarios y un diagrama de bloques que une cada ecuación con su bloque de Simulink.
3. **Modelo de Simulink y guías**: el mismo sistema en MATLAB, Simulink y Aerospace Blockset, más una introducción a MBSE, Capella y ARCADIA.

El método sigue a [Visualizing quaternions](https://eater.net/quaternions), de Grant Sanderson y Ben Eater: primero *qué* hacen, después *cómo* y *por qué*, subiendo una dimensión a la vez. Los textos, las escenas y el código son originales.

## Por dónde empezar

| Quiero… | Voy a |
|---|---|
| Un plan de estudio día a día | [Plan hasta el 4 de enero](documentos/01-plan-de-estudio.md) |
| No equivocarme con los signos | [Convenciones](documentos/02-convenciones.md) |
| Entender y modificar el modelo | [Simulink y Aerospace Blockset](documentos/03-simulink.md) |
| Saber qué es MBSE y en qué se diferencia de DBSE | [MBSE y DBSE](documentos/04-mbse-y-dbse.md) |
| Practicar con Capella y ARCADIA | [Capella paso a paso](documentos/05-capella-arcadia.md) |

## Usar el modelo

En MATLAB, desde la carpeta `matlab/`:

```matlab
P = cargar_escenario('maniobra');   % libre, frenado, maniobra o nadir
S = simular_simulink(P);
plot(S.t, rad2deg(S.w)), grid on
```

`open actitud_satelite` abre el modelo. Se hizo con MATLAB R2026b, Simulink, Aerospace Blockset y Aerospace Toolbox. Los ejercicios guiados están en `matlab/ejemplos`.

![Modelo de Simulink](documentos/img/simulink-general.png)

Para correr la web en tu equipo: `npm run servir` y abre <http://localhost:8137>. No hay nada que instalar aparte de Node.

## Por qué creerle

Cada escenario se resuelve de cuatro maneras, que se comparan entre sí con `verificar_todo`. La tabla muestra la mayor diferencia contra la versión en JavaScript durante toda la simulación:

| Escenario | `ode45` | Simulink, bloques nativos | `Attitude Dynamics` |
|---|---|---|---|
| Giro libre, 80 s | 5,0·10⁻⁷ ° | 4,1·10⁻⁷ ° | 2,5·10⁻⁷ ° |
| Frenado magnético, 12 000 s | 1,9·10⁻⁴ ° | 2,9·10⁻⁶ ° | 2,8·10⁻⁶ ° |
| Maniobra con ruedas, 150 s | 4,4·10⁻⁵ ° | 2,7·10⁻⁹ ° | 5,7·10⁻⁹ ° |
| Gradiente de gravedad, 12 000 s | 2,0·10⁻⁸ ° | 1,9·10⁻¹² ° | 3,3·10⁻¹² ° |

`Attitude Dynamics` recibe el mismo torque que la planta propia, así que contrasta la dinámica y la cinemática, no las leyes de control. Además, `npm test` compara con soluciones analíticas: precesión de un cuerpo axisimétrico, período de libración por gradiente de gravedad, conservación de energía y momento angular, y orden de convergencia del integrador.

Que las cuatro coincidan demuestra que las ecuaciones están bien resueltas, no que el modelo sea un satélite real.

## Qué no modela

- **Sensores y estimación.** El controlador conoce la actitud exacta. Faltan TRIAD, QUEST y el filtro de Kalman multiplicativo, que son la continuación natural.
- **Ambiente detallado.** La órbita es circular, el campo es un dipolo alineado con el eje terrestre y no hay arrastre, presión solar ni J2.
- **Satélite real.** Es una caja rígida homogénea, con ruedas ideales alineadas con los ejes principales. Los parámetros son verosímiles, no los de una misión.

## Estructura

```
web/          lecciones y laboratorio; el núcleo matemático está en web/js/nucleo
matlab/       funciones, modelo de Simulink, verificación y ejercicios
documentos/   plan de estudio y guías
pruebas/      pruebas del núcleo (npm test)
herramientas/ servidor local y exportación de referencias
```

Los parámetros de los escenarios viven solo en `web/escenarios.json`; MATLAB lee ese mismo archivo. Si lo cambias, ejecuta `npm run referencia` antes de `verificar_todo`.

## Referencia y licencia

F. L. Markley y J. L. Crassidis, *Fundamentals of Spacecraft Attitude Determination and Control*, Springer, 2014.

Código bajo licencia MIT. Incluye [three.js](https://threejs.org) (MIT) y las fuentes Familjen Grotesk y STIX Two (OFL). Es un proyecto personal de estudio y no representa a ninguna institución.
