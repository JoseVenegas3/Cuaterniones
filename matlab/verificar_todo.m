function verificar_todo(ids)
%VERIFICAR_TODO Contrasta tres simulaciones independientes de cada escenario.
%   1. JavaScript (RK4), en referencia/*.csv      2. MATLAB (ode45)
%   3. Simulink (ode4, bloques nativos) y su bloque Attitude Dynamics
%   VERIFICAR_TODO({'libre'}) revisa solo esos escenarios.
%   También compara el álgebra propia con quat2dcm, quatmultiply y angle2quat.
aqui = fileparts(mfilename('fullpath')); addpath(aqui);
if nargin < 1, ids = {'libre','frenado','maniobra','nadir'}; end
if ~isfile(fullfile(aqui, 'actitud_satelite.slx')), construir_modelo(); end

rng(1); e = zeros(1, 3);
for k = 1:200
    p = randn(4,1); p = p/norm(p); q = randn(4,1); q = q/norm(q); ml = @(q) q([4 1 2 3])';
    e(1) = max(e(1), norm(matriz_actitud(q) - quat2dcm(ml(q))));
    e(2) = max(e(2), norm(ml(producto_q(p, q)) - quatmultiply(ml(q), ml(p))));
    e(3) = max(e(3), norm(matriz_actitud(producto_q(p, q)) - matriz_actitud(p)*matriz_actitud(q)));
end
fprintf('A(q) = quat2dcm                 error %.1e\n', e(1));
fprintf('p (x) q = quatmultiply(q, p)    error %.1e\n', e(2));
fprintf('A(p (x) q) = A(p) A(q)          error %.1e\n\n', e(3));
ok = all(e < 1e-12);

tolAngulo = 1e-3; tolW = 1e-6;           % grados; rad/s
fprintf('%-10s %-26s %14s %14s\n', 'Escenario', 'Contra JavaScript', 'actitud [deg]', 'w [rad/s]');
for id = ids
    P = cargar_escenario(id{1});
    R = readmatrix(fullfile(aqui, 'referencia', [id{1} '.csv']));
    [~, x] = simular_ode45(P, R(:,1));
    S = simular_simulink(P);
    k = round(R(:,1)/P.paso) + 1;
    casos = {'MATLAB ode45', x(:,1:4), x(:,5:7)
             'Simulink, bloques nativos', S.q(k,:), S.w(k,:)
             'Attitude Dynamics', S.q_mw(k,:), S.w_mw(k,:)};
    for c = 1:3
        a = angulo_entre(R(:,2:5), casos{c,2}); dw = max(vecnorm(R(:,6:8) - casos{c,3}, 2, 2));
        bien = a < tolAngulo && dw < tolW; ok = ok && bien;
        marca = 'ok'; if ~bien, marca = 'FALLA'; end
        fprintf('%-10s %-26s %14.1e %14.1e  %s\n', id{1}, casos{c,1}, a, dw, marca);
    end
end
if ~ok, error('verificar_todo:falla', 'Hay diferencias sobre la tolerancia.'); end
fprintf('\nTodo coincide.\n');
end

function a = angulo_entre(q, p)
% Mayor ángulo entre dos historias de actitud; q y -q cuentan como iguales.
p = p ./ vecnorm(p, 2, 2); a = 0;
for i = 1:size(q, 1)
    d = producto_q(q(i,:)', [-p(i,1:3) p(i,4)]');
    a = max(a, 2*atan2d(norm(d(1:3)), abs(d(4))));
end
end
