function construir_modelo()
%CONSTRUIR_MODELO Genera actitud_satelite.slx desde cero.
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

function fcn(m, nombre, pos, lineas)
b = [m '/' nombre];
add_block('simulink/User-Defined Functions/MATLAB Function', b, 'Position', pos);
c = find(sfroot, '-isa', 'Stateflow.EMChart', 'Path', b);
c.Script = [strjoin(lineas, newline) newline 'end' newline];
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
