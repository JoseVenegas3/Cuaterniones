%% Ejercicio 1: que las convenciones no te engañen
% Corre por secciones (Ctrl+Enter). Antes de cada una, escribe tu predicción.
addpath(fullfile(fileparts(which('ej01_convenciones')), '..'));

%% 1. El mismo giro en los dos órdenes
e = [0; 0; 1]; th = deg2rad(90);
q_mc = [e*sin(th/2); cos(th/2)]          % Markley y Crassidis: escalar al final
q_ml = q_mc([4 1 2 3])'                  % MATLAB: escalar primero, fila

%% 2. ¿Gira el vector o giran los ejes?
v = [1; 0; 0];
en_cuerpo = matriz_actitud(q_mc) * v     % componentes de v vistas desde el cuerpo
igual     = quat2dcm(q_ml) * v           % el Aerospace Toolbox entrega lo mismo
girado    = matriz_actitud(q_mc)' * v    % el vector girado +90 grados en torno a z

%% 3. Componer: primero p, después q
p = [sin(pi/4); 0; 0; cos(pi/4)]; q = q_mc;
A_total = matriz_actitud(q) * matriz_actitud(p);
r = producto_q(q, p);                                 % libro: el segundo va a la izquierda
r_ml = quatmultiply(p([4 1 2 3])', q([4 1 2 3])');    % MATLAB: el segundo va a la derecha
fprintf('Error con el libro:  %.1e\n', norm(A_total - matriz_actitud(r)));
fprintf('Error con MATLAB:    %.1e\n', norm(A_total - quat2dcm(r_ml)));

%% 4. Rómpelo a propósito
% Pasa q_mc a quat2dcm sin reordenar. Sale una matriz de rotación válida,
% ortogonal, sin ningún aviso... y equivocada. Por eso cuesta tanto detectarlo.
A_mala = quat2dcm(q_mc')
