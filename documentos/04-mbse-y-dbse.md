# MBSE y DBSE

## La diferencia en una frase

En la ingeniería de sistemas **basada en documentos** (DBSE), la verdad del sistema está repartida en archivos que las personas mantienen coherentes. En la **basada en modelos** (MBSE), está en un modelo cuyos elementos se conectan entre sí, y los documentos son vistas de ese modelo.

MBSE no significa hacer más diagramas. Un dibujo en PowerPoint tiene cajas; un modelo tiene **objetos**. Si «Rueda de reacción» aparece en cinco diagramas, es el mismo objeto cinco veces, y al renombrarlo cambia en todos.

## El mismo cambio, de dos maneras

Supón que las ruedas elegidas entregan 0,5 mN·m en vez de 2.

| Paso | Con documentos | Con un modelo |
|---|---|---|
| Registrar el cambio | Editas la planilla de componentes | Editas una propiedad del componente |
| Saber a quién afecta | Preguntas, o confías en la memoria | Sigues los enlaces: componente → función → requisito |
| Detectar lo inconsistente | En la próxima revisión, si alguien lo nota | Las reglas de validación marcan lo que perdió coherencia |
| Comprobar el efecto | Buscas qué simulación usaba ese valor | El requisito apunta a la simulación que lo verifica |

Puedes probar la última fila en el laboratorio: en «Maniobra con ruedas», baja el torque máximo por rueda de 2 a 0,5 mN·m. El tiempo para quedar a menos de 1° sube de 38 a 43 s. Si el requisito era 40 s, dejó de cumplirse.

## Lo que MBSE no resuelve

- Un modelo puede ser coherente y estar equivocado.
- Cuesta: hay que aprender herramienta, lenguaje y método, y alguien debe mantenerlo.
- En un proyecto chico y estable, una planilla bien cuidada puede bastar.
- No reemplaza la simulación. El modelo de arquitectura dice **qué** partes hay y cómo se relacionan; Simulink dice **cómo se comportan** en el tiempo.

## Tres cosas que se confunden

| Concepto | Qué es | En este contexto |
|---|---|---|
| Lenguaje | Con qué símbolos se expresa el modelo | SysML, o el lenguaje propio de Capella |
| Método | Qué se modela, y en qué orden | ARCADIA |
| Herramienta | Dónde se construye | Capella |

**Capella no es una herramienta SysML.** Implementa ARCADIA con un lenguaje propio, inspirado en SysML. SysML es un lenguaje de propósito general que no impone un método; ARCADIA es un método con un lenguaje más acotado, enfocado en diseñar arquitecturas. El sitio de Capella mantiene una [comparación oficial](https://mbse-capella.org/arcadia_capella_sysml_tool.html). Conviene tenerlo claro cuando te pidan «familiarizarte con SysML usando Capella»: las ideas se transfieren, la notación no es idéntica.

| En SysML v1 | Lo más parecido en Capella |
|---|---|
| Caso de uso | Capacidad (*Capability*) |
| Bloque | Componente (*Component*) |
| Actividad y acción | Función (*Function*) |
| Diagrama interno de bloques | Diagrama de arquitectura |
| Diagrama de secuencia | Escenario (*Exchange Scenario*) |
| Diagrama de estados | Modos y estados (*Modes & States*) |

## Autoevaluación

1. ¿Por qué un diagrama en PowerPoint no es MBSE aunque se vea igual?
2. Nombra un cambio en el ADCS que afecte a energía y a estructura.
3. ¿Qué pregunta responde Capella que Simulink no puede? ¿Y al revés?
