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

## 4. Subir la fidelidad con el Aerospace Blockset

| Simplificación de aquí | Bloque que la reemplaza |
|---|---|
| Órbita circular | Orbit Propagator |
| Dipolo magnético | International Geomagnetic Reference Field |
| Dinámica y cinemática propias | Attitude Dynamics, o Spacecraft Dynamics (órbita y actitud juntas) |
| Referencia fija | Attitude Profile (Nadir Pointing, Sun Tracking o Geographic Pointing) |

Cambia uno a la vez y repite la comparación. `Attitude Dynamics` pide posición y velocidad aunque no uses el gradiente de gravedad, y no incluye ruedas: su efecto se suma al torque externo como `L_rueda − ω × h`.
