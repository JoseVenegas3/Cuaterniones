%% Ejercicio 2: el eje intermedio
% Pregunta: sin torques, ¿en torno a cuál eje principal es inestable el giro?
addpath(fullfile(fileparts(which('ej02_giro_libre')), '..'));
nombres = {'x (intermedia)', 'y (mayor)', 'z (menor)'};
figure('Name', 'Giro libre');
for eje = 1:3
    P = cargar_escenario('libre');
    P.w0 = 0.01*ones(3,1); P.w0(eje) = 1;
    [t, x] = simular_ode45(P);
    subplot(3, 1, eje); plot(t, x(:,5:7)); grid on
    title(['Giro en torno a ' nombres{eje}]); ylabel('\omega [rad/s]');
    H = zeros(size(t));
    for k = 1:numel(t), H(k) = norm(P.J*x(k,5:7)'); end
    fprintf('%-15s |H| varía %.1e (relativo)\n', nombres{eje}, (max(H)-min(H))/H(1));
end
xlabel('t [s]'); legend x y z
% Reto: linealiza la ecuación de Euler cerca de w = [1 0 0]. ¿Qué signo tiene
% el exponente al cuadrado, y qué producto de inercias lo decide?
