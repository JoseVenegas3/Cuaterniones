# Simulink y Aerospace Blockset

## 1. Leer el modelo

Abre `matlab/actitud_satelite.slx`. Sigue la señal en este orden:

![Modelo completo](img/simulink-general.png)

| Bloque | Pregunta que responde | Archivo |
|---|---|---|
| Ambiente | ¿Dónde estoy y qué campo magnético hay? | `ambiente.m` |
| Controlador | ¿Qué torque quiero? | `ley_control.m` |
| Actuadores | ¿Qué torque puedo dar? | `actuadores.m` |
| Gradiente de gravedad | ¿Qué me perturba? | `gradiente_gravedad.m` |
| Dinámica | ¿Cómo cambia ω? | bloques nativos |
| Cinemática | ¿Cómo cambia *q*? | bloques nativos |
| Planta de contraste | ¿Coincide con el bloque oficial? | `Attitude Dynamics` |

Dinámica y Cinemática están armadas con bloques nativos para que veas la ecuación dibujada:

![Dinámica](img/simulink-dinamica.png)

![Cinemática](img/simulink-cinematica.png)

Todos los parámetros vienen de la estructura `P`. El modelo completo lo genera `construir_modelo.m`; si quieres un cambio permanente, hazlo ahí, porque al ejecutarlo se sobrescribe el `.slx`.

## 2. Tres ideas que evitan problemas

**El estado vive en los integradores.** Este modelo tiene diez estados: cuatro de *q*, tres de ω y tres de *h*. Todo lo demás se calcula a partir de ellos. Si Simulink reclama un lazo algebraico, busca un camino cerrado que no pase por un integrador.

**El paso importa.** Aquí se usa `ode4` de paso fijo para comparar con JavaScript muestra a muestra. En el frenado magnético, un paso de 1 s daba 0,018° de error al final de tres horas, porque la saturación del dipolo introduce un quiebre. Con 0,125 s bajó a 0,0003°. La prueba siempre es la misma: reduce el paso a la mitad y mira si el resultado cambia.

**La norma se degrada.** Ningún integrador común conserva |*q*| = 1. Por eso hay un `Quaternion Normalize` a la salida del integrador.

## 3. Ejercicios en el modelo

1. **Rehaz la cinemática.** En un modelo vacío arma `q̇ = ½ q [0 ω]` con ω constante. Compara con la solución exacta: un giro de ángulo |ω|*t*.
2. **Rompe la convención.** Intercambia las entradas del producto de cuaterniones y corre `verificar_todo({'libre'})`. ¿Qué magnitud falla y cuál no?
3. **Agrega una perturbación.** Suma un torque constante de 1 µN·m en *x* durante la maniobra. El error final no llega a cero: calcula cuánto debería valer con *kp* y compruébalo.
4. **Reemplaza el control.** Cambia el MATLAB Function del controlador por bloques nativos, incluido `Saturation`.

## 4. El lazo con sensores: `adcs_completo.slx`

En el primer modelo el controlador conoce la actitud exacta. En este solo ve lo que deduce de los sensores:

![Lazo con sensores y estimador](img/simulink-adcs.png)

| Bloque | Qué hace | Archivo |
|---|---|---|
| Sensores | Mide con ruido, sesgo y pérdidas de señal | `sensores.m` |
| Estimador | TRIAD, método q y filtro de Kalman multiplicativo | `estimador.m`, `mekf.m` |
| Control | Usa la fuente que indique `P.fuente` | `control_adcs.m` |

```matlab
P = cargar_adcs();
P.fuente = 1;                      % 0 exacta, 1 TRIAD, 2 método q, 3 MEKF
S = simular_adcs_simulink(P);
```

**Conviven dos relojes.** El satélite es continuo y se integra cada 0,05 s. El software de vuelo corre cada 0,5 s y entre muestras mantiene su último torque. Los bloques Sensores, Estimador y Control tienen por eso un tiempo de muestreo propio.

**El sesgo pesa más que el ruido.** Con TRIAD, el error de la estimación es de 0,6°, pero la cámara queda 2,7° al lado. El control frena una velocidad que no existe, la del sesgo β del giróscopo, y se equilibra en un error de 2·*kd*·β/*kp*. El filtro estima β y lo resta, y el error de actitud baja a 0,012°.

**El ruido es siempre el mismo.** Se lee de `referencia/adcs_ruido.csv`, para que JavaScript, MATLAB y Simulink se puedan comparar muestra a muestra. Para un vuelo distinto: `P.ruido = randn(size(P.ruido))`.

Ejercicios:

1. Comprueba la fórmula del sesgo: duplica *kp* y mira si el error de apuntamiento baja a la mitad.
2. Pon `P.giroSigmaU = 0` solo dentro de `mekf.m`. El filtro creerá que el sesgo no cambia. ¿Qué pasa con la covarianza y con el error?
3. Quita el rastreador y provoca un eclipse. ¿En torno a qué eje crece más la incertidumbre, y qué tiene que ver con el campo magnético?

`verificar_adcs` compara los tres lenguajes en los cinco experimentos de la página.

## 5. La misión: `mision_completa.slx`

Cuatro horas, desde que el satélite sale del cohete hasta que fotografía Santiago:

![Misión completa](img/simulink-mision.png)

| Bloque | Qué hace | Archivo |
|---|---|---|
| Sensores | Mide con ruido, sombra y fallas | `sensores_mision.m`, `medir.m` |
| Software de vuelo | Estima, elige el modo, vigila y controla | `software_mision.m`, `referencia_mision.m` |
| Actuadores | Aplica límites y fallas | `actuadores_mision.m` |
| Entorno | Torques magnético y de gravedad | `torque_externo.m`, `entorno_mision.m` |

```matlab
P = cargar_mision(1, 7000);        % se traba la rueda y a los 7000 s
S = simular_mision_simulink(P);
stairs(S.t/3600, S.modo)           % 0 frenar, 1 al Sol, 2 a Santiago, 3 seguro
```

**El software solo ve lo que vería a bordo.** Recibe las mediciones y el momento de las ruedas, y conoce la hora y la órbita. Nunca recibe la actitud real ni un aviso de falla: la deduce, igual que un satélite.

**Las ruedas guardan, los magnetorques sacan.** Un torque externo pequeño y constante llena las ruedas en horas. Por eso los magnetorques trabajan siempre un poco, aunque el apuntamiento lo hagan las ruedas.

Ejercicios:

1. Pon `P.descarga = 0` y `P.dipoloResidual = 0.2*[1;-1;1]`. Grafica `S.h` y encuentra cuándo se llena la primera rueda.
2. Provoca la falla 2 a los 13 000 s con `P.vigilancia` en 0 y en 1. Compara `S.nis` en ambos casos.
3. Con la falla 4 a los 600 s el satélite nunca deja de girar. Agrega en `software_mision.m` una regla que use las ruedas. ¿Caben los 7 °/s en su momento máximo?

4. Con `P.encandila = 1`, el Sol y la Tierra ciegan al rastreador según su montaje. Elige uno en la página [Visión](https://josevenegas3.github.io/Cuaterniones/vision.html), ponlo en `P.montaje` y compara `S.sigma` con el montaje original. Después escribe tu propio mapa: recorre azimut y elevación con dos ciclos `for` y llama a `rastreador_ve.m`.

`verificar_mision` compara los tres lenguajes y `verificar_entorno` mide las simplificaciones del ambiente.

## 6. Subir la fidelidad con el Aerospace Blockset

| Simplificación de aquí | Bloque que la reemplaza |
|---|---|
| Órbita circular | Orbit Propagator |
| Dipolo magnético, alineado o inclinado | International Geomagnetic Reference Field |
| Dinámica y cinemática propias | Attitude Dynamics, o Spacecraft Dynamics (órbita y actitud juntas) |
| Referencia fija | Attitude Profile (Nadir Pointing, Sun Tracking o Geographic Pointing) |

Cambia uno a la vez y repite la comparación. `Attitude Dynamics` pide posición y velocidad aunque no uses el gradiente de gravedad, y no incluye ruedas: su efecto se suma al torque externo como `L_rueda − ω × h`.
