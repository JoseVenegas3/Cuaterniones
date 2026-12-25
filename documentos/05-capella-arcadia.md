# Capella y ARCADIA paso a paso

Objetivo: modelar el mismo ADCS del laboratorio y conectar un requisito con su simulación. La guía asume Capella 7.1 en Windows. No incluye el modelo terminado: construirlo es el ejercicio.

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

Crea un proyecto en *File > New > Capella Project*, llámalo `ADCS_6U` y ve a **System Analysis**.

1. En un diagrama **[MCB] Missions Capabilities Blank**, crea la misión *Observar la Tierra* y las capacidades *Estabilizar el satélite* y *Apuntar la cámara*.
2. Agrega los actores: *Segmento terreno*, *Ambiente espacial* y *Subsistema de energía*.
3. En un diagrama **[SDFB] System Data Flow Blank**, crea estas funciones y sus intercambios:

| Función | Recibe | Entrega |
|---|---|---|
| Medir el entorno | campo magnético, dirección del Sol | mediciones |
| Estimar la actitud | mediciones | actitud y velocidad estimadas |
| Calcular el torque | actitud y velocidad estimadas, actitud deseada | torque pedido |
| Aplicar el torque | torque pedido | torque sobre el satélite |

4. En un diagrama **[SAB] System Architecture Blank**, asigna las funciones al sistema y a los actores.

## Parte 3. Cómo funcionará

1. En **Logical Architecture**, usa la transición de funciones que ofrece el Activity Explorer. Capella copia las funciones y **guarda el enlace** con las originales: esa es la trazabilidad.
2. En un diagrama **[LAB] Logical Architecture Blank**, crea los componentes *Sensado*, *Estimador*, *Controlador* y *Actuación*, y asigna las funciones.
3. Crea un **Exchange Scenario** para «Apuntar la cámara», con los mensajes en orden temporal.
4. En **Modes & States**, dibuja los modos *Frenado*, *Apuntamiento* y *Seguro*. Anota la condición de cada transición, por ejemplo «|ω| < 0,5 °/s».

Compara tu diagrama lógico con el del laboratorio. Hay una diferencia importante: allá no existe el estimador, porque el controlador recibe la actitud exacta. El modelo de arquitectura muestra qué le falta a esa simulación. Compáralo después con `adcs_completo.slx`, donde *Sensores*, *Estimador* y *Control* sí están separados.

## Parte 4. Del requisito a la simulación

En **Physical Architecture**, crea los componentes físicos y dales los valores de `web/escenarios.json`. Luego completa la cadena:

| Requisito | Función | Componente | Escenario | Resultado |
|---|---|---|---|---|
| R1. Bajar de 10 °/s a menos de 0,5 °/s en 3 h | Aplicar el torque | Magnetorques, 0,2 A·m² | Frenado magnético | Mídelo |
| R2. Girar 120° y quedar a menos de 1° en 40 s | Calcular el torque | Ruedas, 2 mN·m | Maniobra con ruedas | 38 s, cumple con poco margen |
| R3. No superar 30 mN·m·s por rueda | Aplicar el torque | Ruedas, 30 mN·m·s | Maniobra con ruedas | Mídelo |

Para un ejemplo más completo, usa la [misión](https://josevenegas3.github.io/Cuaterniones/mision.html): sus cuatro modos forman una máquina de estados que puedes dibujar en Capella, y cada falla es un escenario contra el cual revisar los requisitos.

Los requisitos son inventados para el ejercicio. Puedes escribirlos en la descripción de cada elemento o instalar el complemento *Requirements Viewpoint*, que es opcional.

Por último, valida: clic derecho sobre el modelo y *Validate Model*. Lee cada aviso y decide si es un error o algo que aún no modelas.

## Prueba final

Cambia el torque de las ruedas a 0,5 mN·m. Sin abrir Simulink, usa el Semantic Browser para responder qué función y qué requisito están en riesgo. Después compruébalo en el laboratorio. Si puedes hacer ese recorrido, entendiste para qué sirve MBSE.
