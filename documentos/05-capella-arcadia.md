# Capella y ARCADIA paso a paso

Objetivo: modelar el mismo ADCS del laboratorio y conectar un requisito con su simulación. La guía asume Capella 7.1 en Windows.

El modelo terminado está en [`capella/ADCS_6U`](../capella/ADCS_6U). Úsalo como solución: arma tu versión, compárala y, si te trabas, mira cómo está hecho. Para abrirlo, *File > Import > General > Existing Projects into Workspace > Select root directory*, elige esa carpeta y marca *Copy projects into workspace*. Así practicas sobre una copia.

> Los nombres de menús y diagramas están en inglés, como en la herramienta. Si alguno difiere en tu versión, guíate por el Activity Explorer.

## Las capas de ARCADIA

| Capa | Pregunta | En nuestro ADCS |
|---|---|---|
| Operational Analysis | ¿Qué necesitan los usuarios? | Alguien necesita imágenes de una zona |
| System Analysis | ¿Qué debe hacer el sistema? | Frenar el giro inicial y apuntar la cámara |
| Logical Architecture | ¿Cómo funcionará, sin elegir equipos? | Estimador, controlador, actuación |
| Physical Architecture | ¿Con qué se construye? | Computador, ruedas, magnetorques, sensores |

Hay una capa adicional, EPBS, que organiza lo que se compra o fabrica. Déjala para después.

La regla principal: **primero las funciones, después los componentes**. Una función es un verbo («estimar actitud»); un componente es un sustantivo («computador de a bordo»).

## Parte 1. Explorar un modelo hecho

1. Abre `capella.exe`, dentro de la carpeta `capella` que descomprimiste, y elige un *workspace* vacío.
2. Tu descarga trae un ejemplo en `samples/IFE_samplemodel.zip`: el sistema de entretenimiento de un avión. Impórtalo con *File > Import > General > Existing Projects into Workspace > Select archive file*.
3. Abre el archivo `.aird`. El **Activity Explorer** muestra las capas en orden.
4. Abre un diagrama de arquitectura lógica, elige una función y mira el **Semantic Browser**: lista todo lo que se relaciona con ella. Eso es lo que un dibujo no tiene.

## Parte 2. Qué debe hacer el sistema

Antes de hablar del satélite, mira la capa operacional del modelo terminado. Solo dice quién necesita qué:

![Capa operacional: el usuario pide un lugar y el centro de operaciones entrega la imagen](img/capella/oab-necesidad.svg)

Ahora crea un proyecto en *File > New > Capella Project* y llámalo `Mi_ADCS`, para que no choque con el terminado. Ve a **System Analysis**.

1. En un diagrama **[MCB] Missions Capabilities Blank**, crea la misión *Observar la Tierra* y las capacidades *Estabilizar el satélite*, *Apuntar la cámara* y *Protegerse de una falla*.
2. Agrega los actores: *Segmento terreno*, *Ambiente espacial*, *Cuerpo del satélite* y *Subsistema de energía*. El sistema es el ADCS, así que el cuerpo queda afuera: es lo que el ADCS mueve.
3. En un diagrama **[SDFB] System Data Flow Blank**, crea estas funciones y sus intercambios:

| Función | Recibe | Entrega |
|---|---|---|
| Medir | Sol, estrellas y campo; giro y orientación | mediciones |
| Estimar la actitud | mediciones | actitud y giro estimados |
| Decidir el modo | coordenadas, actitud estimada, giro medido | modo y actitud deseada |
| Calcular el torque | actitud y giro estimados, modo y actitud deseada, momento acumulado | torque y dipolo pedidos |
| Aplicar el torque | torque y dipolo pedidos, energía | torque, momento acumulado |

4. En un diagrama **[SAB] System Architecture Blank**, asigna las funciones al sistema y a los actores. Debería quedar parecido a esto:

![El ADCS, sus cinco funciones y los cuatro actores](img/capella/sab-sistema.svg)

## Parte 3. Cómo funcionará

1. En **Logical Architecture**, usa la transición de funciones que ofrece el Activity Explorer. Capella copia las funciones y **guarda el enlace** con las originales: esa es la trazabilidad.
2. Divide las funciones que esconden varias cosas. *Medir*, por ejemplo, se convierte en cuatro, una por sensor. Compara con [las quince funciones lógicas](img/capella/ldfb-funciones.svg) del modelo terminado.
3. En un diagrama **[LAB] Logical Architecture Blank**, crea los componentes *Sensado*, *Estimador*, *Supervisor*, *Controlador* y *Actuación*, y asigna las funciones.

![Los cinco componentes lógicos y lo que se envían](img/capella/lab-arquitectura.svg)

4. Crea una **cadena funcional** desde *Pedir la foto* hasta *Girar*. Muestra qué funciones participan para cumplir una sola capacidad:

![Cadena funcional «Del pedido al giro»](img/capella/lab-cadena.svg)

5. Crea un **Exchange Scenario** para «Apuntar la cámara», con los mensajes en orden temporal. [Este es el del modelo](img/capella/es-foto.svg).
6. En **Modes & States**, dibuja los modos y anota la condición de cada transición:

![Modos Frenado, Paneles al Sol, Foto y Seguro](img/capella/msm-modos.svg)

Esta máquina es la misma que ejecuta la [misión](https://josevenegas3.github.io/Cuaterniones/mision.html), y los componentes lógicos corresponden a bloques de `mision_completa.slx`:

| Componente lógico | En `mision_completa.slx` |
|---|---|
| Sensado | *Sensores* |
| Estimador, Supervisor y Controlador | *Software de vuelo* |
| Actuación | *Actuadores* |
| Ambiente espacial | *Entorno* |
| Cuerpo del satélite | *Dinámica* y *Cinemática* |

Compara también con el diagrama del laboratorio. Allá no existe el estimador, porque el controlador recibe la actitud exacta: la arquitectura muestra qué le falta a esa simulación.

## Parte 4. Del requisito a la simulación

En **Physical Architecture**, crea los equipos y despliega el software sobre ellos. Dales los valores de `web/escenarios.json` como *Property Values*.

![Equipos en amarillo, software en azul y conexiones en rojo](img/capella/pab-equipos.svg)

Luego completa la cadena. Los requisitos son inventados para el ejercicio:

| Requisito | Función del sistema | Dónde se prueba | Resultado |
|---|---|---|---|
| R1. Bajar de 10 °/s a menos de 0,5 °/s en 3 h | Calcular y aplicar el torque | Laboratorio, frenado magnético | 0,93 h |
| R2. Girar 120° y quedar a menos de 1° en 40 s | Calcular y aplicar el torque | Laboratorio, maniobra con ruedas | 38 s, con poco margen |
| R3. No acumular más de 30 mN·m·s por rueda | Calcular y aplicar el torque | Misión | 3,2 mN·m·s |
| R4. Centrar la foto a 1 km o menos de Santiago | Todas menos medir | Misión | 0,21 km en la peor pasada |
| R5. Conocer la actitud con 0,05° RMS o menos | Medir y estimar | Misión | 0,008° |
| R6. Pasar a modo seguro en 10 min o menos si falla una rueda | Decidir el modo | Misión, falla de la rueda y | 7,9 min |

En el modelo, cada requisito es un *Constraint* enlazado a sus funciones, con su límite y su escenario. Existe un complemento, *Requirements Viewpoint*, hecho para esto; no lo usé para que el modelo abra sin instalar nada.

La cadena no se rompe en silencio: `npm test` lee el archivo de Capella, revisa que sus valores sean los de `escenarios.json` y vuelve a simular para comprobar los seis requisitos.

## Parte 5. Validar

Haz clic derecho sobre el modelo y elige *Validate Model*. Lee cada aviso y decide si es un error o algo que aún no modelas.

Este modelo termina con 0 errores y 144 advertencias. Las principales son:

| Advertencia | Por qué queda |
|---|---|
| *is not realized by any Configuration Item* | No se modeló la capa EPBS |
| *shall be realized by a lower level function port* | Son funciones físicas: no hay una capa de funciones más abajo |
| *Node does not realize any Logical Component* | El enlace lo tiene el software desplegado en el equipo, no el equipo |
| *Actor … not present in any Functional Chains or Scenarios* | Hay actores que participan, pero no salen en las cadenas dibujadas |

La validación sirvió de verdad. Capella pedía enlazar cada intercambio lógico con uno de la capa anterior, y al hacerlo aparecieron dos que no tenían con qué enlazarse: el *giro medido* que usa el supervisor para saber si terminó de frenar, y el *momento acumulado* que necesita el controlador para descargar las ruedas. La capa de sistema estaba incompleta y hubo que agregarlos. En un documento de texto es fácil que un hueco así pase inadvertido.

## Prueba final

Cambia el torque de las ruedas a 0,5 mN·m. Sin abrir Simulink, usa el Semantic Browser para responder qué función y qué requisito están en riesgo. Después compruébalo en el laboratorio. Si puedes hacer ese recorrido, entendiste para qué sirve MBSE.

## Cómo se generó el modelo

Lo escribe un programa que usa las clases de Capella, en [`herramientas/capella`](../herramientas/capella). `Modelo.java` describe el ADCS completo y `Generador.java` crea los diagramas. Para rehacerlo, en Git Bash:

```bash
herramientas/capella/generar.sh "C:/ruta/a/capella" "C:/ruta/a/una/carpeta/nueva"
```

No modifica tu instalación ni borra nada. No lo necesitas para usar el modelo: para aprender, edítalo a mano.
