# Convenciones

Casi todos los errores al pasar del libro a Simulink vienen de aquí. Son silenciosos: una convención equivocada produce una rotación perfectamente válida, solo que es otra.

## Las tres preguntas

Ante cualquier cuaternión ajeno, pregunta:

1. **¿Dónde va el escalar?** ¿Primero o al final?
2. **¿Qué convierte?** ¿Componentes inerciales a cuerpo, o al revés?
3. **¿Cómo se multiplica?** ¿El giro posterior va a la izquierda o a la derecha?

## Tabla de equivalencias

| | Markley y Crassidis | MATLAB, Aerospace Toolbox y Blockset |
|---|---|---|
| Orden | `[q1 q2 q3 q4]`, escalar al final | `[q0 q1 q2 q3]`, escalar primero |
| Valores | `[e·sen(θ/2); cos(θ/2)]` | `[cos(θ/2), e·sen(θ/2)]` |
| Matriz inercial → cuerpo | `A(q)` | `quat2dcm(q)`: la misma |
| Primero *p*, después *q* | `q ⊗ p` | `quatmultiply(p, q)` |
| Cinemática | `q̇ = ½ [ω; 0] ⊗ q` | `0.5*quatmultiply(q, [0 w])` |
| Error de actitud | `δq = q ⊗ q_ref⁻¹` | `quatmultiply(quatinv(qref), q)` |

La causa es una sola. El libro define `⊗` para que `A(p ⊗ q) = A(p) A(q)`, y eso invierte los factores respecto del producto de Hamilton que usa MATLAB: `p ⊗ q` equivale a `quatmultiply(q, p)`.

## Activa y pasiva

Son dos lecturas del mismo giro:

- **Activa:** el vector gira y los ejes quedan quietos. Es `q v q⁻¹`, la de las lecciones 1 a 5.
- **Pasiva:** el vector queda quieto y giran los ejes. Es `A(q) v`, la de ADCS.

Sus matrices son traspuestas entre sí.

## El caso de `Attitude Dynamics`

La documentación llama a la salida del bloque `q_body2icrf`, lo que invita a pensar que hay que conjugarla. En R2026b, comparando numéricamente en los cuatro escenarios, esa salida resultó ser **el mismo cuaternión** del libro, con el escalar primero: `quat2dcm(q)` lleva de inercial a cuerpo. Con el conjugado, la actitud difería hasta en 180°, aunque la velocidad angular seguía siendo correcta.

La lección va más allá de este bloque: no confíes en el nombre de una señal. Prueba con un giro conocido y asimétrico, por ejemplo 90° en torno a z.

## En este repositorio

- `web/js/nucleo` y las funciones de `matlab/` usan la convención del libro.
- Las señales de `actitud_satelite.slx` usan la de MathWorks. Cada bloque convierte a la vista: `q = [q_ml(2:4); q_ml(1)]`.
- El marco orbital tiene *z* hacia el nadir e *y* contraria a la normal de la órbita.
- Todo está en unidades SI y radianes. Los grados aparecen solo al mostrar.
