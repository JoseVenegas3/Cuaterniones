# Plan hasta el 4 de enero

Son once días, con dos feriados. La meta no es dominarlo todo, sino llegar pudiendo explicar el lazo de control, modificar el modelo y conversar sobre MBSE con un ejemplo propio. Cada jornada supone dos a tres horas.

| Día | Tema | Qué hacer | Sabrás que está listo cuando… |
|---|---|---|---|
| Jue 24 | Intuición | Lecciones 1 a 3 | Explicas por qué *q* y −*q* son la misma actitud |
| Vie 25 | Feriado | — | — |
| Sáb 26 | Cuaterniones | Lecciones 4 a 6; libro, capítulo 2 | Explicas el ½ sin mirar la fórmula |
| Dom 27 | Convenciones y MATLAB | [Convenciones](02-convenciones.md) y `ej01_convenciones` | Predices el resultado de cada sección antes de correrla |
| Lun 28 | Dinámica | Libro, capítulo 3; laboratorio «Giro libre»; `ej02_giro_libre` | Deduces qué eje es inestable |
| Mar 29 | Simulink | [Guía de Simulink](03-simulink.md), partes 1 a 3 | Rehaces el subsistema Cinemática en un modelo vacío |
| Mié 30 | Control | Libro, capítulo 7; laboratorio «Maniobra»; `ej03_maniobra` | Eliges *kp* y *kd* a partir de un tiempo de respuesta |
| Jue 31 | MBSE | [MBSE y DBSE](04-mbse-y-dbse.md), sesión corta | Das un ejemplo de cambio que un documento no propaga |
| Vie 1 | Feriado | — | — |
| Sáb 2 | Capella | [Guía de Capella](05-capella-arcadia.md), partes 1 a 3 | Tienes una función asignada a un componente lógico |
| Dom 3 | Integración | Guía de Capella, partes 4 y 5; repaso | Sigues un requisito desde el modelo hasta un gráfico de Simulink |
| Lun 4 | Comienza la práctica | — | — |

Si te atrasas, conserva este orden de prioridad: convenciones, Simulink, control, MBSE, Capella.

## Preguntas para el primer día

1. ¿Qué convención de cuaterniones usan, y dónde está escrita?
2. ¿Qué subsistema voy a modelar y qué decisión se tomará con la simulación?
3. ¿Qué versión de MATLAB usan y qué toolboxes tienen licencia?
4. ¿Ya existe un modelo en Capella? ¿Quién lo mantiene?
5. ¿Contra qué datos se valida el modelo?
6. ¿Qué parte de la información puedo sacar del computador del trabajo?

## Después

Lo que sigue en el libro es determinar la actitud con sensores (capítulos 4 a 6). Parte por las [lecciones 7 a 9](https://josevenegas3.github.io/Cuaterniones/#l7), que lo explican con un solo eje. La página [Estimación](https://josevenegas3.github.io/Cuaterniones/estimacion.html) lo muestra completo y `adcs_completo.slx` es el mismo sistema en Simulink. Para aprenderlo de verdad, escribe tu propio TRIAD con dos vectores ruidosos y compáralo con `triad.m`.

La página [Misión](https://josevenegas3.github.io/Cuaterniones/mision.html) junta todo en un vuelo de cuatro horas. Sirve también para practicar una conversación de trabajo: elige una falla, predice qué hará el satélite, compruébalo y propón un cambio en `software_mision.m`.
