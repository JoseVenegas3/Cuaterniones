function verificar_adcs(experimentos)
%VERIFICAR_ADCS Compara el lazo con sensores en JavaScript, MATLAB y Simulink.
%   VERIFICAR_ADCS([1 2]) revisa el lazo original y solo esos experimentos.
%   Los tres usan el mismo ruido (referencia/adcs_ruido.csv). El método q se
%   resuelve distinto en cada lenguaje: Newton en JavaScript, eig en MATLAB.
aqui = fileparts(mfilename('fullpath')); addpath(aqui);
if nargin < 1, experimentos = 1:4; end
P = cargar_adcs();
R = readmatrix(fullfile(aqui, 'referencia', 'adcs.csv'));
k = round(R(:,1)/P.Ts) + 1; ok = true;
casos = {'MATLAB', simular_adcs(P); 'Simulink', simular_adcs_simulink(P)};
fprintf('%-10s %12s %12s %12s %12s %12s %14s\n', 'Contra JS', 'real [deg]', 'MEKF [deg]', 'TRIAD [deg]', 'q [deg]', 'sesgo [°/s]', 'sigma (rel)');
for c = 1:2
    S = casos{c,2};
    d = [angulo(R(:,2:5), S.q(k,:)), angulo(R(:,12:15), S.q_est(k,:)), angulo(R(:,25:28), S.q_triad(k,:)), ...
        angulo(R(:,29:32), S.q_q(k,:)), rad2deg(max(vecnorm(R(:,16:18) - S.beta_est(k,:), 2, 2))), ...
        max(abs(S.sigma(k,:)./R(:,19:24) - 1), [], 'all')];
    bien = all(d < 1e-6); ok = ok && bien; marca = 'ok'; if ~bien, marca = 'FALLA'; end
    fprintf('%-10s %12.1e %12.1e %12.1e %12.1e %12.1e %14.1e  %s\n', casos{c,1}, d, marca);
end

% --- Los otros experimentos de la página Estimación ---
V = readmatrix(fullfile(aqui, 'referencia', 'adcs_variantes.csv'));
variantes = {'Control con TRIAD', {'fuente',1}
             'Eclipse sin estrellas', {'usarEstrellas',0, 'eclipseDesde',200, 'eclipseHasta',500}
             'Ciego a mitad de giro', {'fuente',1, 'eclipseDesde',10, 'eclipseHasta',300}
             'Filtro sobreconfiado', {'usarEstrellas',0, 'confianza',5}};
fprintf('\n%-23s %-10s %12s %12s %14s\n', 'Experimento', 'Contra JS', 'real [deg]', 'MEKF [deg]', 'sigma (rel)');
for i = experimentos
    Q = P; c = variantes{i,2};
    for j = 1:2:numel(c), Q.(c{j}) = c{j+1}; end
    R = V(V(:,1) == i, 2:end); k = round(R(:,1)/P.Ts) + 1;
    casos = {'MATLAB', simular_adcs(Q); 'Simulink', simular_adcs_simulink(Q)};
    for n = 1:2
        S = casos{n,2};
        d = [angulo(R(:,2:5), S.q(k,:)), angulo(R(:,6:9), S.q_est(k,:)), max(abs(S.sigma(k,:)./R(:,10:15) - 1), [], 'all')];
        bien = all(d < 1e-6); ok = ok && bien; marca = 'ok'; if ~bien, marca = 'FALLA'; end
        fprintf('%-23s %-10s %12.1e %12.1e %14.1e  %s\n', variantes{i,1}, casos{n,1}, d, marca);
    end
end
if ~ok, error('verificar_adcs:falla', 'Hay diferencias sobre la tolerancia.'); end
end

function a = angulo(q, p)
a = 0;
for i = 1:size(q, 1)
    d = producto_q(q(i,:)', [-p(i,1:3) p(i,4)]');
    a = max(a, 2*atan2d(norm(d(1:3)), abs(d(4))));
end
end
