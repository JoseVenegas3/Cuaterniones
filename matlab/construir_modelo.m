function construir_modelo()
%CONSTRUIR_MODELO Genera actitud_satelite.slx, adcs_completo.slx y mision_completa.slx.
%   Leer este archivo es una buena forma de entender el modelo: cada línea
%   agrega un bloque o una conexión. Dentro del modelo los cuaterniones usan
%   la convención de MathWorks (escalar primero); las funciones .m usan la de
%   Markley y Crassidis, y la conversión queda a la vista en cada bloque.
m = 'actitud_satelite';
aqui = fileparts(mfilename('fullpath'));
if bdIsLoaded(m), close_system(m, 0); end
new_system(m); load_system({'aerolibutil', 'aerolibsatdyn', 'simulink'});
set_param(m, 'SolverType', 'Fixed-step', 'Solver', 'ode4', 'FixedStep', 'P.paso', ...
    'StopTime', 'P.duracion', 'SaveOutput', 'off', 'SaveTime', 'off', ...
    'SignalLogging', 'on', 'SignalLoggingName', 'logsout', 'ReturnWorkspaceOutputs', 'on', ...
    'PreLoadFcn', "if ~exist('P','var'), P = cargar_escenario('maniobra'); end");

% ---- Nivel superior -------------------------------------------------------
add_block('simulink/Sources/Clock', [m '/Reloj'], 'Position', [30 88 60 118]);
fcn(m, 'Ambiente', [110 70 230 170], ...
    {'function [B_b, rhat, r] = fcn(t, q_ml, P)'
     '% Órbita y campo magnético. q_ml: escalar primero.'
     'q = [q_ml(2:4); q_ml(1)];'
     '[B, r, rhat] = ambiente(t, P);'
     'B_b = matriz_actitud(q) * B;'});
fcn(m, 'Controlador', [310 60 430 180], ...
    {'function [L_pedido, m_pedido] = fcn(B_b, q_ml, w, P)'
     '% Software de vuelo: ver ley_control.m'
     'q = [q_ml(2:4); q_ml(1)];'
     '[L_pedido, m_pedido] = ley_control(q, w, B_b, P);'});
fcn(m, 'Actuadores', [510 60 630 200], ...
    {'function [L_rueda, L_mag] = fcn(L_pedido, m_pedido, B_b, h, P)'
     '% Ruedas de reacción y magnetorques con sus límites: ver actuadores.m'
     '[L_rueda, L_mag] = actuadores(L_pedido, m_pedido, h, B_b, P);'});
fcn(m, 'Gradiente de gravedad', [510 270 630 350], ...
    {'function L_gg = fcn(rhat, r, q_ml, P)'
     '% Perturbación ambiental: ver gradiente_gravedad.m'
     'q = [q_ml(2:4); q_ml(1)];'
     'L_gg = gradiente_gravedad(q, rhat, r, P);'});
add_block('simulink/Math Operations/Add', [m '/Torque externo'], 'Inputs', '++', 'Position', [690 160 720 210]);

dinamica(m, [790 60 920 200]);
cinematica(m, [1000 60 1120 140]);
contraste(m, [790 290 920 400]);

con = {'Reloj/1','Ambiente/1'; 'Ambiente/1','Controlador/1'; 'Ambiente/1','Actuadores/3'
       'Ambiente/2','Gradiente de gravedad/1'; 'Ambiente/3','Gradiente de gravedad/2'
       'Controlador/1','Actuadores/1'; 'Controlador/2','Actuadores/2'
       'Actuadores/1','Dinámica/1'; 'Actuadores/2','Torque externo/1'
       'Gradiente de gravedad/1','Torque externo/2'; 'Torque externo/1','Dinámica/2'
       'Dinámica/1','Cinemática/1'; 'Dinámica/1','Controlador/3'; 'Dinámica/2','Actuadores/4'
       'Cinemática/1','Ambiente/2'; 'Cinemática/1','Controlador/2'; 'Cinemática/1','Gradiente de gravedad/3'
       'Actuadores/1','Planta de contraste/1'; 'Torque externo/1','Planta de contraste/2'
       'Dinámica/1','Planta de contraste/3'; 'Dinámica/2','Planta de contraste/4'};
conectar(m, con);
registrar(m, 'Cinemática', 1, 'q'); registrar(m, 'Dinámica', 1, 'w'); registrar(m, 'Dinámica', 2, 'h');
registrar(m, 'Planta de contraste', 1, 'q_mw'); registrar(m, 'Planta de contraste', 2, 'w_mw');

add_block('simulink/Sinks/Scope', [m '/Actitud (q)'], 'Position', [1190 80 1220 120]);
add_block('simulink/Sinks/Scope', [m '/Velocidad (w)'], 'Position', [1190 160 1220 200]);
conectar(m, {'Cinemática/1','Actitud (q)/1'; 'Dinámica/1','Velocidad (w)/1'});
terminar(m);
set_param(m, 'Creator', 'cuaterniones-adcs', 'ModifiedByFormat', 'cuaterniones-adcs');

save_system(m, fullfile(aqui, [m '.slx']));
close_system(m, 0);
adcs_completo(aqui);
mision_completa(aqui);
end

% ---------------------------------------------------------------------------
function adcs_completo(aqui)
% Planta continua + software de vuelo discreto (cada P.Ts segundos). El control
% nunca ve la actitud real, salvo que P.fuente sea 0.
m = 'adcs_completo';
if bdIsLoaded(m), close_system(m, 0); end
new_system(m); load_system(m);
set_param(m, 'SolverType', 'Fixed-step', 'Solver', 'ode4', 'FixedStep', 'P.paso', ...
    'StopTime', 'P.duracion', 'SaveOutput', 'off', 'SaveTime', 'off', ...
    'SignalLogging', 'on', 'SignalLoggingName', 'logsout', 'ReturnWorkspaceOutputs', 'on', ...
    'PreLoadFcn', "if ~exist('P','var') || ~isfield(P,'ruido'), P = cargar_adcs(); end");

add_block('simulink/Sources/Clock', [m '/Reloj'], 'Position', [30 400 60 430]);
fcn(m, 'Perturbación', [620 380 760 450], {'function L_ext = fcn(t, q_ml, P)'
    '% Gradiente de gravedad sobre la actitud real'
    '[~, r, rhat] = ambiente(t, P);'
    'L_ext = gradiente_gravedad([q_ml(2:4); q_ml(1)], rhat, r, P);'});
dinamica(m, [860 100 990 240]);
cinematica(m, [1080 90 1200 170]);
add_block('simulink/Continuous/Integrator', [m '/Ángulo del giróscopo'], 'InitialCondition', '[0;0;0]', 'Position', [1110 230 1150 270]);

fcn(m, 'Sensores', [60 100 200 240], {'function m = fcn(q_ml, w, giro, P)'
    '% Mide la actitud real y le agrega ruido, sesgo y pérdidas de señal: ver sensores.m'
    'persistent k beta previo'
    'if isempty(k), k = 0; beta = zeros(3,1); previo = zeros(3,1); end'
    'q = [q_ml(2:4); q_ml(1)];'
    '[m, beta] = sensores(k, q, w, giro - previo, beta, P.ruido(k+1,:)'', P);'
    'previo = giro; k = k + 1;'}, {'m','15'}, 'P.Ts');
fcn(m, 'Estimador', [290 90 430 260], {'function [q_est, w_est, beta_est, sigma, q_triad, q_q] = fcn(m, P)'
    '% TRIAD, método q y MEKF con las mismas mediciones: ver estimador.m'
    'persistent k q b C qT qQ'
    'if isempty(k), k = 0; q = [0;0;0;1]; b = zeros(3,1); C = eye(6); qT = q; qQ = q; end'
    '[q, b, C, w, qT, qQ] = estimador(q, b, C, qT, qQ, m, k, P);'
    'k = k + 1;'
    'q_est = q; w_est = w; beta_est = b; sigma = sqrt(diag(C)); q_triad = qT; q_q = qQ;'}, ...
    {'m','15'; 'q_est','4'; 'sigma','6'; 'q_triad','4'; 'q_q','4'}, 'P.Ts');
fcn(m, 'Control', [600 90 740 290], {'function L_rueda = fcn(q_est, w_est, q_triad, q_q, m, h, q_ml, w, P)'
    '% Elige la fuente de actitud (P.fuente) y respeta los límites de las ruedas'
    'q = [q_ml(2:4); q_ml(1)];'
    'L_rueda = control_adcs(q, w, q_est, w_est, q_triad, q_q, m(1:3), h, P);'}, ...
    {'m','15'; 'q_est','4'; 'q_triad','4'; 'q_q','4'}, 'P.Ts');

conectar(m, {'Sensores/1','Estimador/1'; 'Estimador/1','Control/1'; 'Estimador/2','Control/2'
    'Estimador/5','Control/3'; 'Estimador/6','Control/4'; 'Sensores/1','Control/5'
    'Control/1','Dinámica/1'; 'Perturbación/1','Dinámica/2'; 'Dinámica/1','Cinemática/1'
    'Dinámica/1','Ángulo del giróscopo/1'; 'Dinámica/2','Control/6'; 'Cinemática/1','Control/7'; 'Dinámica/1','Control/8'
    'Reloj/1','Perturbación/1'; 'Cinemática/1','Perturbación/2'
    'Cinemática/1','Sensores/1'; 'Dinámica/1','Sensores/2'; 'Ángulo del giróscopo/1','Sensores/3'});
registrar(m, 'Cinemática', 1, 'q'); registrar(m, 'Dinámica', 1, 'w'); registrar(m, 'Dinámica', 2, 'h');
for s = {1, 3, 4, 5, 6; 'q_est', 'beta_est', 'sigma', 'q_triad', 'q_q'}
    registrar(m, 'Estimador', s{1}, s{2});
end
add_block('simulink/Sinks/Scope', [m '/Sesgo estimado'], 'Position', [500 330 530 360]);
add_block('simulink/Sinks/Scope', [m '/Incertidumbre (1 sigma)'], 'Position', [440 400 470 430]);
conectar(m, {'Estimador/3','Sesgo estimado/1'; 'Estimador/4','Incertidumbre (1 sigma)/1'});
set_param(m, 'Creator', 'cuaterniones-adcs', 'ModifiedByFormat', 'cuaterniones-adcs');
save_system(m, fullfile(aqui, [m '.slx']));
close_system(m, 0);
end

% ---------------------------------------------------------------------------
function mision_completa(aqui)
% Del despliegue a la foto. Planta continua; sensores, software de vuelo y
% actuadores corren cada P.Ts segundos.
m = 'mision_completa';
if bdIsLoaded(m), close_system(m, 0); end
new_system(m); load_system(m);
set_param(m, 'SolverType', 'Fixed-step', 'Solver', 'ode4', 'FixedStep', 'P.paso', ...
    'StopTime', 'P.duracion', 'SaveOutput', 'off', 'SaveTime', 'off', ...
    'SignalLogging', 'on', 'SignalLoggingName', 'logsout', 'ReturnWorkspaceOutputs', 'on', ...
    'PreLoadFcn', "if ~exist('P','var') || ~isfield(P,'nodo0'), P = cargar_mision(); end");
add_block('simulink/Sources/Clock', [m '/Reloj'], 'Position', [560 440 590 470]);
fcn(m, 'Sensores', [60 100 200 240], {'function m = fcn(q_ml, w, giro, P)'
    '% Giróscopo, magnetómetro, sensor solar y rastreador, con sus fallas'
    'persistent k beta previo'
    'if isempty(k), k = 0; beta = zeros(3,1); previo = zeros(3,1); end'
    '[m, beta] = sensores_mision(k, [q_ml(2:4); q_ml(1)], w, giro - previo, beta, P.ruido(k+1,:)'', P);'
    'previo = giro; k = k + 1;'}, {'m','15'}, 'P.Ts');
fcn(m, 'Software de vuelo', [290 90 450 270], {'function [L_pedido, m_pedido, modo, q_est, beta_est, sigma, nis] = fcn(m, h, P)'
    '% Estimador, modos de vuelo, vigilancia y control: ver software_mision.m'
    'persistent k S'
    'if isempty(k), k = 0; S = estado_mision(); end'
    '[S, L_pedido, m_pedido] = software_mision(S, k, m, h, P);'
    'k = k + 1;'
    'modo = S.modo; q_est = S.q; beta_est = S.beta; sigma = sqrt(diag(S.C)); nis = S.nis;'}, ...
    {'m','15'; 'q_est','4'; 'sigma','6'; 'modo','1'; 'nis','1'}, 'P.Ts');
fcn(m, 'Actuadores', [560 90 700 220], {'function [L_rueda, m_real] = fcn(L_pedido, m_pedido, h, P)'
    '% Límites y fallas de ruedas y magnetorques'
    'persistent k'
    'if isempty(k), k = 0; end'
    '[L_rueda, m_real] = actuadores_mision(k*P.Ts, L_pedido, m_pedido, h, P);'
    'k = k + 1;'}, cell(0,2), 'P.Ts');
fcn(m, 'Entorno', [780 330 920 440], {'function L_ext = fcn(t, q_ml, m_real, P)'
    '% Gradiente de gravedad y torque magnético sobre la actitud real'
    'L_ext = torque_externo(t, [q_ml(2:4); q_ml(1)], m_real, P);'});
dinamica(m, [1000 100 1130 240]);
cinematica(m, [1220 90 1340 170]);
add_block('simulink/Continuous/Integrator', [m '/Ángulo del giróscopo'], 'InitialCondition', '[0;0;0]', 'Position', [1250 230 1290 270]);
add_block('simulink/Sinks/Scope', [m '/Modo de vuelo'], 'Position', [500 330 530 360]);
add_block('simulink/Sinks/Scope', [m '/Residuos'], 'Position', [500 390 530 420]);
conectar(m, {'Sensores/1','Software de vuelo/1'; 'Software de vuelo/1','Actuadores/1'; 'Software de vuelo/2','Actuadores/2'
    'Software de vuelo/3','Modo de vuelo/1'; 'Software de vuelo/7','Residuos/1'
    'Actuadores/1','Dinámica/1'; 'Entorno/1','Dinámica/2'; 'Dinámica/1','Cinemática/1'; 'Dinámica/1','Ángulo del giróscopo/1'
    'Dinámica/2','Software de vuelo/2'; 'Dinámica/2','Actuadores/3'
    'Reloj/1','Entorno/1'; 'Cinemática/1','Entorno/2'; 'Actuadores/2','Entorno/3'
    'Cinemática/1','Sensores/1'; 'Dinámica/1','Sensores/2'; 'Ángulo del giróscopo/1','Sensores/3'});
registrar(m, 'Cinemática', 1, 'q'); registrar(m, 'Dinámica', 1, 'w'); registrar(m, 'Dinámica', 2, 'h');
for s = {3, 4, 5, 6, 7; 'modo', 'q_est', 'beta_est', 'sigma', 'nis'}
    registrar(m, 'Software de vuelo', s{1}, s{2});
end
set_param(m, 'Creator', 'cuaterniones-adcs', 'ModifiedByFormat', 'cuaterniones-adcs');
save_system(m, fullfile(aqui, [m '.slx']));
close_system(m, 0);
end

% ---------------------------------------------------------------------------
function dinamica(m, pos)
% J w' = L_rueda + L_ext - w x (J w + h),   h' = -L_rueda
s = nuevo(m, 'Dinámica', pos, {'L_rueda','L_ext'}, {'w','h'});
add_block('simulink/Math Operations/Add', [s '/Suma de torques'], 'Inputs', '++-', 'Position', [190 40 220 110]);
add_block('simulink/Math Operations/Gain', [s '/J inversa'], 'Gain', 'inv(P.J)', 'Multiplication', 'Matrix(K*u)', 'Position', [260 55 320 95]);
add_block('simulink/Continuous/Integrator', [s '/Integra w'], 'InitialCondition', 'P.w0', 'Position', [360 55 400 95]);
add_block('simulink/Math Operations/Gain', [s '/J'], 'Gain', 'P.J', 'Multiplication', 'Matrix(K*u)', 'Position', [360 180 420 220]);
add_block('simulink/Math Operations/Gain', [s '/Reacción'], 'Gain', '-1', 'Position', [190 270 230 300]);
add_block('simulink/Continuous/Integrator', [s '/Integra h'], 'InitialCondition', '[0;0;0]', 'Position', [280 265 320 305]);
add_block('simulink/Math Operations/Add', [s '/Momento angular'], 'Inputs', '++', 'Position', [470 180 500 230]);
fcn(s, 'w x H', [250 140 320 200], {'function y = fcn(w, H)', '% Acoplamiento giroscópico', 'y = cross(w, H);'});
conectar(s, {'L_rueda/1','Suma de torques/1'; 'L_ext/1','Suma de torques/2'; 'w x H/1','Suma de torques/3'
    'Suma de torques/1','J inversa/1'; 'J inversa/1','Integra w/1'; 'Integra w/1','w/1'
    'Integra w/1','J/1'; 'J/1','Momento angular/1'; 'L_rueda/1','Reacción/1'; 'Reacción/1','Integra h/1'
    'Integra h/1','h/1'; 'Integra h/1','Momento angular/2'; 'Integra w/1','w x H/1'; 'Momento angular/1','w x H/2'});
Simulink.BlockDiagram.arrangeSystem(s);
end

function cinematica(m, pos)
% q' = 1/2 q * [0 w]  con el producto de Hamilton y escalar primero:
% es la misma ecuación que q' = 1/2 [w;0] (x) q de Markley y Crassidis.
s = nuevo(m, 'Cinemática', pos, {'w'}, {'q'});
add_block('simulink/Sources/Constant', [s '/Cero'], 'Value', '0', 'Position', [40 40 70 60]);
add_block('simulink/Signal Routing/Mux', [s '/w como cuaternión'], 'Inputs', '[1 3]', 'Position', [130 40 135 100]);
add_block('aerolibutil/Quaternion Multiplication', [s '/Producto de cuaterniones'], 'Position', [200 40 290 110]);
add_block('simulink/Math Operations/Gain', [s '/Un medio'], 'Gain', '0.5', 'Position', [330 60 370 90]);
add_block('simulink/Continuous/Integrator', [s '/Integra q'], 'InitialCondition', '[P.q0(4); P.q0(1:3)]', 'Position', [410 55 450 95]);
add_block('aerolibutil/Quaternion Normalize', [s '/Normaliza'], 'Position', [490 55 560 95]);
conectar(s, {'Cero/1','w como cuaternión/1'; 'w/1','w como cuaternión/2'
    'Normaliza/1','Producto de cuaterniones/1'; 'w como cuaternión/1','Producto de cuaterniones/2'
    'Producto de cuaterniones/1','Un medio/1'; 'Un medio/1','Integra q/1'; 'Integra q/1','Normaliza/1'; 'Normaliza/1','q/1'});
Simulink.BlockDiagram.arrangeSystem(s);
end

function contraste(m, pos)
% La misma planta con el bloque Attitude Dynamics del Aerospace Blockset. El
% bloque no conoce las ruedas: su efecto entra como el torque L_rueda - w x h.
% OJO: el puerto se llama q_body2icrf, pero numéricamente es el mismo cuaternión
% de Markley y Crassidis (salvo el orden): quat2dcm(q) lleva de inercial a cuerpo.
% El nombre alude a la rotación activa. Conjugarlo da un error de hasta 180°;
% verificar_todo lo comprueba.
s = nuevo(m, 'Planta de contraste', pos, {'L_rueda','L_ext','w','h'}, {'q_mw','w_mw'});
fcn(s, 'Torque equivalente', [180 40 300 160], {'function M = fcn(L_rueda, L_ext, w, h)', 'M = L_rueda + L_ext - cross(w, h);'});
b = [s '/Attitude Dynamics'];
add_block('aerolibsatdyn/Attitude Dynamics', b, 'Position', [380 50 540 150]);
set_param(b, 'useGravGrad', 'off', 'dateOut', 'off', 'inertia', 'P.J', 'angleUnits', 'Radians', ...
    'attitude', '[P.q0(4) P.q0(1:3)'']', 'attitudeRate', 'P.w0''');
% Posición y velocidad son entradas obligatorias, pero sin gradiente no influyen.
add_block('simulink/Sources/Constant', [s '/Posición'], 'Value', '[P.radioTierra + P.altura; 0; 0]', 'Position', [180 200 300 230]);
add_block('simulink/Sources/Constant', [s '/Velocidad'], 'Value', '[0; sqrt(P.mu/(P.radioTierra + P.altura)); 0]', 'Position', [180 250 300 280]);
conectar(s, {'L_rueda/1','Torque equivalente/1'; 'L_ext/1','Torque equivalente/2'; 'w/1','Torque equivalente/3'
    'h/1','Torque equivalente/4'; 'Posición/1','Attitude Dynamics/1'; 'Velocidad/1','Attitude Dynamics/2'
    'Torque equivalente/1','Attitude Dynamics/3'
    'Attitude Dynamics/1','q_mw/1'; 'Attitude Dynamics/2','w_mw/1'});
Simulink.BlockDiagram.arrangeSystem(s);
end

% ---- Utilidades -----------------------------------------------------------
function s = nuevo(m, nombre, pos, entradas, salidas)
s = [m '/' nombre];
add_block('built-in/Subsystem', s, 'Position', pos);
for k = 1:numel(entradas)
    add_block('simulink/Sources/In1', [s '/' entradas{k}], 'Position', [40 60*k 70 60*k+14]);
end
for k = 1:numel(salidas)
    add_block('simulink/Sinks/Out1', [s '/' salidas{k}], 'Position', [640 60*k 670 60*k+14]);
end
end

function fcn(m, nombre, pos, lineas, tam, Ts)
% tam: tamaños que no son los habituales.  Ts: tiempo de muestreo, si es discreto.
if nargin < 5, tam = cell(0, 2); end
b = [m '/' nombre];
add_block('simulink/User-Defined Functions/MATLAB Function', b, 'Position', pos);
c = find(sfroot, '-isa', 'Stateflow.EMChart', 'Path', b);
c.Script = [strjoin(lineas, newline) newline 'end' newline];
if nargin > 5, c.ChartUpdate = 'DISCRETE'; c.SampleTime = Ts; end
d = find(c, '-isa', 'Stateflow.Data', 'Name', 'P');
if ~isempty(d), d.Scope = 'Parameter'; d.Tunable = false; end
% Dentro de un lazo cerrado Simulink no puede deducir los tamaños: se declaran.
for d = find(c, '-isa', 'Stateflow.Data')'
    switch d.Name
        case 'P', continue
        case {'t','r'}, n = '1';
        case 'q_ml', n = '4';
        otherwise, n = '3';
    end
    propio = strcmp(tam(:,1), d.Name);
    if ~any(strcmp(d.Scope, {'Input','Output'})), continue, end
    if any(propio), n = tam{propio, 2}; end
    d.Props.Array.Size = n;
end
end

function conectar(s, pares)
for k = 1:size(pares, 1)
    add_line(s, pares{k,1}, pares{k,2}, 'autorouting', 'smart');
end
end

function registrar(m, bloque, puerto, nombre)
h = get_param([m '/' bloque], 'PortHandles');
set_param(h.Outport(puerto), 'DataLogging', 'on', 'DataLoggingNameMode', 'Custom', 'DataLoggingName', nombre);
end

function terminar(m)
h = get_param([m '/Planta de contraste'], 'PortHandles');
for k = 1:2
    p = get_param(h.Outport(k), 'Position');
    n = sprintf('%s/Fin %d', m, k);
    add_block('simulink/Sinks/Terminator', n, 'Position', [p(1)+60 p(2)-8 p(1)+76 p(2)+8]);
    q = get_param(n, 'PortHandles'); add_line(m, h.Outport(k), q.Inport(1));
end
end
