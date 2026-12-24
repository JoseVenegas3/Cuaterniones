%% Ejercicio 3: diseñar las ganancias de una maniobra
% Para errores pequeños, dq ~ theta/2 y cada eje se comporta como
%     J*theta'' + kd*theta' + (kp/2)*theta = 0
% Entonces: kp = 2*J*wn^2   y   kd = 2*z*wn*J
addpath(fullfile(fileparts(which('ej03_maniobra')), '..'));
P = cargar_escenario('maniobra');

wn = 0.20; z = 1.0;                      % <- cambia esto
J = max(diag(P.J));
P.kp = 2*J*wn^2; P.kd = 2*z*wn*J;
S = simular_simulink(P);

err = 2*acosd(min(1, abs(S.q*P.qRef)));
fuera = find(err > 1, 1, 'last');
fprintf('kp = %.2e, kd = %.2e\n', P.kp, P.kd);
if fuera == numel(S.t), disp('No llega a menos de 1 grado.');
else, fprintf('Error < 1 grado desde t = %.1f s\n', S.t(fuera+1)); end
fprintf('Momento máximo en ruedas: %.1f de %.1f mN·m·s\n', 1e3*max(abs(S.h(:))), 1e3*P.momentoMaxRueda);

figure('Name', 'Maniobra');
subplot(3,1,1); plot(S.t, err); grid on; ylabel('error [°]');
subplot(3,1,2); plot(S.t, rad2deg(S.w)); grid on; ylabel('\omega [°/s]'); legend x y z
subplot(3,1,3); plot(S.t, 1e3*S.h); grid on; ylabel('h ruedas [mN·m·s]'); xlabel('t [s]');
% Reto 1: ¿con qué wn aparece la saturación de torque? ¿Y la de momento?
% Reto 2: pon P.caminoCorto = 0 y explica por qué el satélite gira 240 grados.
