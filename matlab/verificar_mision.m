function verificar_mision(casos, soloSimulink)
%VERIFICAR_MISION Compara la misión en JavaScript, MATLAB y Simulink, y el entorno con el Aerospace Toolbox.
%   VERIFICAR_MISION(0:5) recorre la misión nominal, las cuatro fallas y el rastreador encandilado.
%   VERIFICAR_MISION(casos, true) omite MATLAB puro, que es la parte lenta.
aqui = fileparts(mfilename('fullpath')); addpath(aqui);
if nargin < 1, casos = 0:5; end
if nargin < 2, soloSimulink = false; end
nombres = {'Nominal', 'Rueda y', 'Salto del sesgo', 'Estrellas', 'Magnetorques', 'Encandilado'};
R = readmatrix(fullfile(aqui, 'referencia', 'mision.csv')); ok = true;
P = cargar_mision(); Z = readmatrix(fullfile(aqui, 'referencia', 'adcs_ruido.csv'));
e = max(abs(generar_ruido(size(Z,1), 2027) - Z), [], 'all'); ok = ok && e < 1e-12;
fprintf('Generador de ruido contra JavaScript: %.1e\n', e);
fprintf('%-16s %-10s %12s %12s %12s %8s\n', 'Falla', 'Contra JS', 'real [deg]', 'MEKF [deg]', 'h [N·m·s]', 'modos');
for c = casos
    V = R(R(:,1) == c, 2:end); P = cargar_mision(mod(c, 5), V(1, end)); P.encandila = double(c == 5); k = round(V(:,1)/P.Ts) + 1;
    corridas = {'Simulink', @simular_mision_simulink; 'MATLAB', @simular_mision};
    for n = 1:2 - soloSimulink
        S = corridas{n,2}(P); listo = V(:,13) > 0;
        d = [angulo(V(:,2:5), S.q(k,:)), angulo(V(listo,14:17), S.q_est(k(listo),:)), max(abs(V(:,9:11) - S.h(k,:)), [], 'all')];
        iguales = isequal(V(:,12), S.modo(k));
        % Simulink normaliza el cuaternión a la salida y no en el estado: si el satélite
        % gira rápido por horas (falla 4), difiere ~6e-4 grados. Con medio paso, 24 veces menos.
        bien = d(1) < 1e-3 && d(2) < 1e-3 && d(3) < 1e-8 && iguales; ok = ok && bien;
        marca = 'ok'; if ~bien, marca = 'FALLA'; end
        si = 'iguales'; if ~iguales, si = 'DISTINTOS'; end
        fprintf('%-16s %-10s %12.1e %12.1e %12.1e %8s  %s\n', nombres{c+1}, corridas{n,1}, d, si, marca);
    end
end
if ~ok, error('verificar_mision:falla', 'Hay diferencias sobre la tolerancia.'); end
end

function a = angulo(q, p)
a = 0;
for i = 1:size(q, 1)
    d = producto_q(q(i,:)', [-p(i,1:3) p(i,4)]'); a = max(a, 2*atan2d(norm(d(1:3)), abs(d(4))));
end
end
